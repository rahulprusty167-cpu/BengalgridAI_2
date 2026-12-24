/* eslint-disable security/detect-object-injection */
// Runs the trained XGBoost model in the browser.
// predictProbability() does fast tree traversal; runModel() adds exact
// path-dependent TreeSHAP (matching shap.TreeExplainer).
import model from '../../data_for_model/xgboost_thermal_model.json';

const learner = model.learner;
const trees = learner.gradient_booster.model.trees;
export const FEATURE_NAMES = learner.feature_names;

const baseProb = Number(String(learner.learner_model_param.base_score).replace(/[[\]]/g, ''));
const BASE_MARGIN = Math.log(baseProb / (1 - baseProb));

const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));

function evalTree(tree, x) {
  let node = 0;
  while (tree.left_children[node] !== -1) {
    const f = tree.split_indices[node];
    node = Math.fround(x[f]) < Math.fround(tree.split_conditions[node])
      ? tree.left_children[node]
      : tree.right_children[node];
  }
  return tree.split_conditions[node];
}

// Fast inference only (use for bulk 50-substation map/table evaluation)
export function predictProbability(features) {
  const x = FEATURE_NAMES.map((name) => features[name]);
  let margin = BASE_MARGIN;
  for (const tree of trees) {
    margin += evalTree(tree, x);
  }
  return { probability: 1 / (1 + Math.exp(-margin)), margin, base: BASE_MARGIN };
}

// Expected tree output when only the features selected by `mask` are known
function expected(tree, x, bit, mask, node = 0) {
  const left = tree.left_children[node];
  if (left === -1) return tree.split_conditions[node];
  const right = tree.right_children[node];
  const f = tree.split_indices[node];
  if (mask & bit.get(f)) {
    const next = Math.fround(x[f]) < Math.fround(tree.split_conditions[node]) ? left : right;
    return expected(tree, x, bit, mask, next);
  }
  const cover = tree.sum_hessian;
  return (cover[left] * expected(tree, x, bit, mask, left)
    + cover[right] * expected(tree, x, bit, mask, right)) / cover[node];
}

// Full inference + exact path-dependent TreeSHAP (use for 1 selected substation)
export function runModel(features) {
  const x = FEATURE_NAMES.map((name) => features[name]);
  const shap = new Array(x.length).fill(0);
  let base = BASE_MARGIN;
  let margin = BASE_MARGIN;

  for (const tree of trees) {
    const used = [...new Set(tree.split_indices.filter((_, i) => tree.left_children[i] !== -1))];
    const n = used.length;
    const bit = new Map(used.map((f, i) => [f, 1 << i]));
    const values = Array.from({ length: 1 << n }, (_, mask) => expected(tree, x, bit, mask));
    base += values[0];
    margin += values[values.length - 1];

    used.forEach((f, i) => {
      for (let mask = 0; mask < values.length; mask++) {
        if (mask & (1 << i)) continue;
        let size = 0;
        for (let m = mask; m; m >>= 1) size += m & 1;
        const weight = (factorial(size) * factorial(n - size - 1)) / factorial(n);
        shap[f] += weight * (values[mask | (1 << i)] - values[mask]);
      }
    });
  }
  return { probability: 1 / (1 + Math.exp(-margin)), margin, base, shap };
}
