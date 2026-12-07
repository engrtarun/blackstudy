from fontTools.ttLib import TTFont

for path in ["logo-lab/fonts/bricolage.ttf", "logo-lab/fonts/fraunces-roman.ttf"]:
    f = TTFont(path)
    print(path)
    if "GSUB" in f:
        feats = sorted({r.FeatureTag for r in f["GSUB"].table.FeatureList.FeatureRecord})
        print(" features:", feats)
    if "fvar" in f:
        print(" axes:", [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in f["fvar"].axes])
    print()
