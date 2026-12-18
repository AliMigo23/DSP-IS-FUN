import React from 'react';
import { FIRFilterParams, FilterDesignResult } from '../lib/signalProcessing';

interface PrintableDesignSheetProps {
  firParams: FIRFilterParams;
  designResult: FilterDesignResult;
  samplingRate: number;
}

export const PrintableDesignSheet: React.FC<PrintableDesignSheetProps> = ({
  firParams,
  designResult,
  samplingRate,
}) => {
  const isFir = firParams.activeTab === 'fir';

  return (
    <div className="print-only-sheet bg-white text-slate-900 p-6 font-sans text-xs">
      {/* Header Banner */}
      <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-600">
            Middle Technical University · Undergraduate Signals & Systems and DSP Laboratory
          </p>
          <h1 className="text-lg font-bold text-slate-950 mt-0.5">
            A. Nagoor Kani Digital Filter Design & Realization Sheet
          </h1>
          <p className="text-xs text-slate-700 mt-0.5">
            {isFir
              ? `Linear-Phase FIR Filter Design (${firParams.designMethod === 'window' ? `${firParams.window.toUpperCase()} Window Method` : 'Frequency Sampling Method'})`
              : `Recursive IIR Filter Design (${firParams.iirApprox === 'butterworth' ? 'Butterworth' : 'Chebyshev Type-I'} via ${firParams.iirMethod === 'blt' ? 'Bilinear Transformation' : 'Impulse Invariance'})`}
          </p>
        </div>
        <div className="text-right font-mono text-[11px] text-slate-700">
          <div>Fs = {samplingRate} Hz</div>
          <div>Response: {firParams.type.toUpperCase()}</div>
          <div>
            Order:{' '}
            {isFir
              ? `N = ${firParams.order} taps`
              : `N = ${designResult.iirCalculatedOrder}`}
          </div>
          <div>
            Status: {designResult.isStable ? 'BIBO STABLE' : 'UNSTABLE'} (max |p| ={' '}
            {designResult.maxPoleRadius.toFixed(4)})
          </div>
        </div>
      </div>

      {/* Specifications & Step-by-Step Math */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="border border-slate-300 rounded p-3">
          <div className="font-bold text-slate-900 mb-1">
            Step 1 — Frequency Specifications
          </div>
          {isFir ? (
            <div className="font-mono text-[11px] space-y-1">
              <div>
                f_c1 = {firParams.cutoffLow} Hz → ω_c1 ={' '}
                {designResult.omegaC1Rad.toFixed(5)} rad/sample (
                {(designResult.omegaC1Rad / Math.PI).toFixed(4)}π)
              </div>
              {(firParams.type === 'bandpass' || firParams.type === 'notch') && (
                <div>
                  f_c2 = {firParams.cutoffHigh} Hz → ω_c2 ={' '}
                  {designResult.omegaC2Rad.toFixed(5)} rad/sample (
                  {(designResult.omegaC2Rad / Math.PI).toFixed(4)}π)
                </div>
              )}
              <div>Symmetry Center α = (N − 1)/2 = {designResult.alphaCenter.toFixed(1)}</div>
            </div>
          ) : (
            <div className="font-mono text-[11px] space-y-1">
              <div>
                Passband f_p = {firParams.iirFp} Hz (α_p = {firParams.iirAlphaP.toFixed(1)} dB)
              </div>
              <div>
                Stopband f_s = {firParams.iirFsStop} Hz (α_s = {firParams.iirAlphaS.toFixed(0)} dB)
              </div>
              <div>
                Pre-warped Analog Ω_p = {designResult.iirOmegaP.toFixed(3)} rad/s, Ω_s ={' '}
                {designResult.iirOmegaS.toFixed(3)} rad/s
              </div>
              <div>
                Calculated Minimum Order N = {designResult.iirCalculatedOrder}, Ripple ε ={' '}
                {designResult.iirEpsilon.toFixed(4)}
              </div>
            </div>
          )}
        </div>

        <div className="border border-slate-300 rounded p-3">
          <div className="font-bold text-slate-900 mb-1">
            {isFir
              ? 'Step 2 & 3 — Analytical h_d[n] & Window w[n]'
              : 'Step 2 — Analog Prototype Poles H(s)'}
          </div>
          {isFir ? (
            <div className="font-mono text-[11px] space-y-1 break-words">
              <div>h_d[n] = {designResult.hdFormula}</div>
              <div>w[n] = {designResult.windowFormula}</div>
            </div>
          ) : (
            <div className="font-mono text-[11px] space-y-1">
              {designResult.sPoles.map((p, idx) => (
                <div key={idx}>
                  s_{idx + 1} = {p.re.toFixed(4)} {p.im >= 0 ? '+' : '−'} j
                  {Math.abs(p.im).toFixed(4)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transfer Function H(z) */}
      <div className="border border-slate-300 rounded p-3 mb-4">
        <div className="font-bold text-slate-900 mb-1">
          Digital Transfer Function H(z)
        </div>
        <div className="font-mono text-[11px] break-all">
          {designResult.transferFunctionHz}
        </div>
      </div>

      {/* Coefficient Table */}
      <div className="border border-slate-300 rounded overflow-hidden mb-4">
        <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-300 font-bold text-slate-900">
          {isFir
            ? `FIR Impulse Response Coefficient Table (N = ${designResult.coeffTable.length})`
            : `IIR Difference Equation Coefficients (Numerator b_k & Denominator a_k)`}
        </div>

        {isFir ? (
          <table className="w-full text-left font-mono text-[10px] border-collapse">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50">
                <th className="py-1 px-2">n</th>
                <th className="py-1 px-2">h_d[n]</th>
                <th className="py-1 px-2">w[n]</th>
                <th className="py-1 px-2">h[n] = h_d[n]·w[n]</th>
              </tr>
            </thead>
            <tbody>
              {designResult.coeffTable.map((row) => (
                <tr key={row.n} className="border-b border-slate-200">
                  <td className="py-0.5 px-2">{row.n}</td>
                  <td className="py-0.5 px-2">{row.hd.toFixed(6)}</td>
                  <td className="py-0.5 px-2">{row.w.toFixed(6)}</td>
                  <td className="py-0.5 px-2 font-semibold">{row.h.toFixed(6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left font-mono text-[10px] border-collapse">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50">
                <th className="py-1 px-2">Index k</th>
                <th className="py-1 px-2">Numerator b_k (Feedforward)</th>
                <th className="py-1 px-2">Denominator a_k (Feedback)</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(
                {
                  length: Math.max(
                    designResult.bCoeffs.length,
                    designResult.aCoeffs.length
                  ),
                },
                (_, k) => (
                  <tr key={k} className="border-b border-slate-200">
                    <td className="py-0.5 px-2">k = {k}</td>
                    <td className="py-0.5 px-2 font-semibold">
                      {(designResult.bCoeffs[k] ?? 0).toFixed(6)}
                    </td>
                    <td className="py-0.5 px-2 font-semibold">
                      {(designResult.aCoeffs[k] ?? 0).toFixed(6)}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Print Footer */}
      <div className="border-t border-slate-300 pt-2 flex items-center justify-between text-[10px] text-slate-600">
        <span>DSP is Fun · Middle Technical University</span>
        <span>
          Designed & Developed by Ali Mushtaq Abbas / Supervised by Dr. Aws Basil
        </span>
      </div>
    </div>
  );
};
