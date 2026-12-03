import React, { useMemo, useState } from 'react';
import { Hammer } from 'lucide-react';
import {
  type CurrencyCode,
  estimateFlooring,
  estimatePaint,
  estimateTiles,
  estimateWallpaper,
  formatCurrency,
} from '../../engines/geometry/construction';

type CalcTab = 'tile' | 'paint' | 'flooring' | 'wallpaper' | 'combined';

export const ConstructionToolsView: React.FC = () => {
  const [tab, setTab] = useState<CalcTab>('tile');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  // Tile inputs
  const [tileFloorArea, setTileFloorArea] = useState(18);
  const [tileLenCm, setTileLenCm] = useState(60);
  const [tileWidCm, setTileWidCm] = useState(60);
  const [tileWaste, setTileWaste] = useState(10);
  const [tilePrice, setTilePrice] = useState(145);
  const [tileLabour, setTileLabour] = useState(280);

  // Paint inputs
  const [wallLen, setWallLen] = useState(14);
  const [wallHt, setWallHt] = useState(3);
  const [openArea, setOpenArea] = useState(4.5);
  const [coats, setCoats] = useState(2);
  const [coverage, setCoverage] = useState(11);
  const [paintPrice, setPaintPrice] = useState(520);
  const [paintLabour, setPaintLabour] = useState(140);

  // Flooring inputs
  const [floorArea, setFloorArea] = useState(20);
  const [packCov, setPackCov] = useState(2.2);
  const [floorWaste, setFloorWaste] = useState(8);
  const [packPrice, setPackPrice] = useState(2400);
  const [floorLabour, setFloorLabour] = useState(220);

  // Wallpaper inputs
  const [wpWidth, setWpWidth] = useState(4.2);
  const [wpHeight, setWpHeight] = useState(2.9);
  const [wpOpen, setWpOpen] = useState(1.8);
  const [rollW, setRollW] = useState(0.53);
  const [rollL, setRollL] = useState(10);
  const [patternRepeat, setPatternRepeat] = useState(0.25);
  const [wpWaste, setWpWaste] = useState(10);
  const [rollPrice, setRollPrice] = useState(1800);

  const [includeInCombined, setIncludeInCombined] = useState({
    tile: true,
    paint: true,
    flooring: false,
    wallpaper: false,
  });

  const tileRes = useMemo(() => {
    try {
      return estimateTiles({
        floorAreaSqMeters: tileFloorArea,
        tileLengthMeters: tileLenCm / 100,
        tileWidthMeters: tileWidCm / 100,
        wastagePercent: tileWaste,
        pricePerTile: tilePrice,
        labourCostPerSqMeter: tileLabour,
      });
    } catch {
      return null;
    }
  }, [tileFloorArea, tileLenCm, tileWidCm, tileWaste, tilePrice, tileLabour]);

  const paintRes = useMemo(() => {
    try {
      return estimatePaint({
        wallLengthMeters: wallLen,
        wallHeightMeters: wallHt,
        openingAreaSqMeters: openArea,
        coats,
        coverageSqMetersPerLitre: coverage,
        pricePerLitre: paintPrice,
        labourCostPerSqMeter: paintLabour,
      });
    } catch {
      return null;
    }
  }, [wallLen, wallHt, openArea, coats, coverage, paintPrice, paintLabour]);

  const floorRes = useMemo(() => {
    try {
      return estimateFlooring({
        areaSqMeters: floorArea,
        packCoverageSqMeters: packCov,
        wastagePercent: floorWaste,
        pricePerPack: packPrice,
        installationPerSqMeter: floorLabour,
      });
    } catch {
      return null;
    }
  }, [floorArea, packCov, floorWaste, packPrice, floorLabour]);

  const wpRes = useMemo(() => {
    try {
      return estimateWallpaper({
        wallWidthMeters: wpWidth,
        wallHeightMeters: wpHeight,
        openingAreaSqMeters: wpOpen,
        rollWidthMeters: rollW,
        rollLengthMeters: rollL,
        patternRepeatMeters: patternRepeat,
        wastagePercent: wpWaste,
        pricePerRoll: rollPrice,
      });
    } catch {
      return null;
    }
  }, [wpWidth, wpHeight, wpOpen, rollW, rollL, patternRepeat, wpWaste, rollPrice]);

  const combinedTotal =
    (includeInCombined.tile ? tileRes?.totalCost ?? 0 : 0) +
    (includeInCombined.paint ? paintRes?.totalCost ?? 0 : 0) +
    (includeInCombined.flooring ? floorRes?.totalCost ?? 0 : 0) +
    (includeInCombined.wallpaper ? wpRes?.totalCost ?? 0 : 0);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Hammer className="h-4 w-4 text-cyan-400" /> Construction & Renovation Estimators
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your own local material and labour rates—no live external pricing dependency.
            </p>
          </div>
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
          >
            <option value="INR">INR (₹)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['tile', 'Tile Estimator'],
              ['paint', 'Paint Estimator'],
              ['flooring', 'Flooring Estimator'],
              ['wallpaper', 'Wallpaper Estimator'],
              ['combined', 'Renovation Summary'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
                tab === id
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'tile' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 grid grid-cols-2 gap-3 text-xs">
            <label>
              Floor Area (m²)
              <input type="number" step="0.5" value={tileFloorArea} onChange={(e) => setTileFloorArea(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Wastage (%)
              <input type="number" step="1" value={tileWaste} onChange={(e) => setTileWaste(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Tile Length (cm)
              <input type="number" step="1" value={tileLenCm} onChange={(e) => setTileLenCm(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Tile Width (cm)
              <input type="number" step="1" value={tileWidCm} onChange={(e) => setTileWidCm(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Price per Tile ({currency})
              <input type="number" step="1" value={tilePrice} onChange={(e) => setTilePrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Labour / m² ({currency})
              <input type="number" step="10" value={tileLabour} onChange={(e) => setTileLabour(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100 space-y-2">
            <div className="text-xs uppercase text-slate-400">Estimated Tile Requirement</div>
            {tileRes ? (
              <>
                <div className="text-3xl font-bold font-mono-tabular text-cyan-400">
                  {tileRes.totalTiles} tiles
                </div>
                <p className="text-xs text-slate-400">
                  Net: {tileRes.netTiles} + Wastage allowance: {tileRes.wastageTiles}
                </p>
                <div className="pt-2 space-y-1 text-sm border-t border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Material Cost</span>
                    <span className="font-mono-tabular">{formatCurrency(tileRes.materialCost, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Labour Cost</span>
                    <span className="font-mono-tabular">{formatCurrency(tileRes.labourCost, currency)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-emerald-400 pt-1">
                    <span>Estimated Total</span>
                    <span className="font-mono-tabular">{formatCurrency(tileRes.totalCost, currency)}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-rose-400">Enter positive area and tile dimensions.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'paint' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 grid grid-cols-2 gap-3 text-xs">
            <label>
              Total Wall Length (m)
              <input type="number" step="0.2" value={wallLen} onChange={(e) => setWallLen(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Wall Height (m)
              <input type="number" step="0.1" value={wallHt} onChange={(e) => setWallHt(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Doors & Windows (m²)
              <input type="number" step="0.2" value={openArea} onChange={(e) => setOpenArea(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Number of Coats
              <input type="number" step="1" min="1" value={coats} onChange={(e) => setCoats(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Coverage (m² / Litre)
              <input type="number" step="0.5" value={coverage} onChange={(e) => setCoverage(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Paint / Litre ({currency})
              <input type="number" step="10" value={paintPrice} onChange={(e) => setPaintPrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label className="col-span-2">
              Labour / m² ({currency})
              <input type="number" step="10" value={paintLabour} onChange={(e) => setPaintLabour(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100 space-y-2">
            <div className="text-xs uppercase text-slate-400">Estimated Paint Volume</div>
            {paintRes ? (
              <>
                <div className="text-3xl font-bold font-mono-tabular text-cyan-400">
                  {paintRes.litresRequired.toFixed(2)} Litres
                </div>
                <p className="text-xs text-slate-400">
                  Paintable area: {paintRes.paintableAreaSqMeters.toFixed(2)} m² (gross{' '}
                  {paintRes.grossWallAreaSqMeters.toFixed(2)} m²)
                </p>
                <div className="pt-2 space-y-1 text-sm border-t border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Material Cost</span>
                    <span className="font-mono-tabular">{formatCurrency(paintRes.materialCost, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Labour Cost</span>
                    <span className="font-mono-tabular">{formatCurrency(paintRes.labourCost, currency)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-emerald-400 pt-1">
                    <span>Estimated Total</span>
                    <span className="font-mono-tabular">{formatCurrency(paintRes.totalCost, currency)}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-rose-400">Check positive wall dimensions and coverage.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'flooring' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 grid grid-cols-2 gap-3 text-xs">
            <label>
              Area (m²)
              <input type="number" step="0.5" value={floorArea} onChange={(e) => setFloorArea(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Pack Coverage (m²)
              <input type="number" step="0.1" value={packCov} onChange={(e) => setPackCov(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Wastage (%)
              <input type="number" step="1" value={floorWaste} onChange={(e) => setFloorWaste(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Price / Pack ({currency})
              <input type="number" step="50" value={packPrice} onChange={(e) => setPackPrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label className="col-span-2">
              Installation / m² ({currency})
              <input type="number" step="10" value={floorLabour} onChange={(e) => setFloorLabour(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100 space-y-2">
            <div className="text-xs uppercase text-slate-400">Estimated Flooring Packs</div>
            {floorRes ? (
              <>
                <div className="text-3xl font-bold font-mono-tabular text-cyan-400">
                  {floorRes.packsRequired} packs
                </div>
                <p className="text-xs text-slate-400">
                  Effective area incl. wastage: {floorRes.effectiveAreaSqMeters.toFixed(2)} m²
                </p>
                <div className="pt-2 space-y-1 text-sm border-t border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Material</span>
                    <span className="font-mono-tabular">{formatCurrency(floorRes.materialCost, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Installation</span>
                    <span className="font-mono-tabular">{formatCurrency(floorRes.installationCost, currency)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-emerald-400 pt-1">
                    <span>Total</span>
                    <span className="font-mono-tabular">{formatCurrency(floorRes.totalCost, currency)}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-rose-400">Enter positive area and pack coverage.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'wallpaper' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 grid grid-cols-2 gap-3 text-xs">
            <label>
              Wall Width (m)
              <input type="number" step="0.1" value={wpWidth} onChange={(e) => setWpWidth(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Wall Height (m)
              <input type="number" step="0.1" value={wpHeight} onChange={(e) => setWpHeight(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Openings (m²)
              <input type="number" step="0.1" value={wpOpen} onChange={(e) => setWpOpen(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Pattern Repeat (m)
              <input type="number" step="0.05" value={patternRepeat} onChange={(e) => setPatternRepeat(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Roll Width (m)
              <input type="number" step="0.01" value={rollW} onChange={(e) => setRollW(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Roll Length (m)
              <input type="number" step="0.5" value={rollL} onChange={(e) => setRollL(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Wastage (%)
              <input type="number" step="1" value={wpWaste} onChange={(e) => setWpWaste(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
            <label>
              Price / Roll ({currency})
              <input type="number" step="50" value={rollPrice} onChange={(e) => setRollPrice(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular" />
            </label>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100 space-y-2">
            <div className="text-xs uppercase text-slate-400">Estimated Wallpaper Rolls</div>
            {wpRes ? (
              <>
                <div className="text-3xl font-bold font-mono-tabular text-cyan-400">
                  {wpRes.rollsRequired} rolls
                </div>
                <p className="text-xs text-slate-400">
                  {wpRes.stripsNeeded} strips needed ({wpRes.usableStripsPerRoll} usable drops/roll)
                </p>
                <div className="pt-2 text-sm border-t border-slate-800 flex justify-between font-semibold text-emerald-400">
                  <span>Estimated Material Cost</span>
                  <span className="font-mono-tabular">{formatCurrency(wpRes.totalCost, currency)}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-rose-400">
                Ensure roll length exceeds wall height + pattern repeat.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'combined' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold">Combined Renovation Budget</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['tile', 'Tile Work', tileRes?.totalCost ?? 0],
                ['paint', 'Painting', paintRes?.totalCost ?? 0],
                ['flooring', 'Flooring', floorRes?.totalCost ?? 0],
                ['wallpaper', 'Wallpaper', wpRes?.totalCost ?? 0],
              ] as const
            ).map(([key, label, cost]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeInCombined[key]}
                    onChange={(e) =>
                      setIncludeInCombined((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                  {label}
                </span>
                <span className="font-mono-tabular font-medium">{formatCurrency(cost, currency)}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-3">
            <span className="text-sm font-semibold">Combined Estimated Budget</span>
            <span className="text-2xl font-bold font-mono-tabular text-emerald-500">
              {formatCurrency(combinedTotal, currency)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
