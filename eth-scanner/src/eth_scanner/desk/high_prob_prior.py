"""Drain-probability prior used for the DefiLlama high-probability tranche.

This is the list prior in ``high_prob_next.json``, on a 0–1 scale. It is
not the live 0–100 drain score. A category contributes its structural
signals. A protocol name or slug can add one more when the word is in the
name. Unaudited protocols (``audits`` of ``"0"``) sit one step higher.
Empty signals stay at 0.1. The prior never exceeds 0.5.
"""

from __future__ import annotations

SIGNAL_ORDER = (
    "vault",
    "lending",
    "cdp",
    "dex",
    "yield",
    "index",
    "staking",
    "farm",
    "derivative",
    "rwa",
)

# Categories whose name does not already contain every signal they carry.
_CATEGORY_SIGNALS = {
    "cdp": ("cdp",),
    "cedefi": ("cdp",),
    "dex aggregator": ("dex",),
    "derivatives": ("derivative",),
    "dexs": ("dex",),
    "farm": ("farm",),
    "indexes": ("dex", "index"),
    "lending": ("lending",),
    "leveraged farming": ("farm",),
    "liquid restaking": ("staking",),
    "liquid staking": ("staking",),
    "nft lending": ("lending",),
    "options vault": ("vault",),
    "rwa": ("rwa",),
    "staking pool": ("staking",),
    "uncollateralized lending": ("lending",),
    "yield": ("yield",),
    "yield aggregator": ("yield",),
    "yield lottery": ("yield",),
}

_UNAUDITED = {
    "vault": 0.4,
    "lending": 0.4,
    "cdp": 0.4,
    "dex": 0.2,
    "yield": 0.2,
    "index": 0.2,
    "staking": 0.2,
    "farm": 0.2,
    "derivative": 0.2,
    "rwa": 0.2,
}
_AUDITED = {
    "vault": 0.3,
    "lending": 0.3,
    "cdp": 0.3,
    "dex": 0.1,
    "yield": 0.1,
    "index": 0.1,
    "staking": 0.1,
    "farm": 0.1,
    "derivative": 0.1,
    "rwa": 0.1,
}


def signals_for(category: str, protocol: str, slug: str = "") -> list[str]:
    """Structural signals for one DefiLlama protocol, in prior order."""
    cat = (category or "").strip().lower()
    found = set(_CATEGORY_SIGNALS.get(cat, ()))
    blob = "%s %s %s" % (cat, protocol or "", slug or "")
    blob = blob.lower()
    for name in SIGNAL_ORDER:
        if name in blob:
            found.add(name)
    return [name for name in SIGNAL_ORDER if name in found]


def drain_prior(signals: list[str], audits: str | int | None) -> float:
    """0.1–0.5 prior. ``audits`` of 0 is the unaudited step."""
    names = [name for name in SIGNAL_ORDER if name in set(signals or [])]
    if not names:
        return 0.1
    weights = _UNAUDITED if str(audits if audits is not None else "").strip() == "0" else _AUDITED
    values = [weights[name] for name in names]
    score = max(values) + 0.1 * (len(values) - 1)
    if score < 0.1:
        return 0.1
    if score > 0.5:
        return 0.5
    return round(score, 2)
