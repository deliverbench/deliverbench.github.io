"""Paired project bootstrap. All system outcomes travel with their project."""
from random import Random
from statistics import mean, quantiles
from records import SCORES, SYSTEMS


def summarize(seed=20261224, draws=100_000):
    projects = list(SCORES.values())
    series = {
        'leaders': [p['final'][0] - p['final'][1] for p in projects],
        'deliveryGap': [mean(p['process']) - mean(p['final']) for p in projects],
    }
    n = len(projects)
    rng = Random(seed)
    samples = {key: [] for key in series}
    for _ in range(draws):
        ids = rng.choices(range(n), k=n)
        for key, values in series.items():
            samples[key].append(sum(values[j] for j in ids) / n)
    out = {'draws': draws, 'seed': seed, 'leadersCompared': [s['name'] for s in SYSTEMS[:2]]}
    for key, values in series.items():
        cuts = quantiles(samples[key], n=40, method='inclusive')
        out[key] = {'mean': round(mean(values), 6), 'ci95': [round(cuts[0], 6), round(cuts[-1], 6)]}
    return out


if __name__ == '__main__':
    import json
    print(json.dumps(summarize(), indent=2))
