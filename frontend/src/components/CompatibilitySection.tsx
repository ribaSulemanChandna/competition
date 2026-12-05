import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Droplet, Search } from 'lucide-react';
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  type BloodGroup,
} from '../data/bloodCompatibility.ts';
import { MedicalNotice } from './MedicalNotice.tsx';
import { TiltCard3D } from './TiltCard3D.tsx';

export function CompatibilitySection() {
  const [selected, setSelected] = useState<BloodGroup>('A+');
  const activeInfo = BLOOD_COMPATIBILITY[selected];

  return (
    <section id="compatibility" className="py-16 sm:py-20 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              3D Blood Group Compatibility Matrix
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Interactive Red-Cell (RBC) Compatibility Guide
            </h2>
            <p className="text-slate-300 text-sm sm:text-base">
              Click any 3D blood group element below to inspect medically standard red blood cell
              donor and recipient rules, or jump straight into filtering live Karachi donors.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 self-start lg:self-auto">
            <Link
              to={`/find-donors?bloodGroup=${encodeURIComponent(selected)}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic"
            >
              <Search className="h-4 w-4" />
              Filter {selected} Donors
            </Link>
            <Link
              to={`/request-blood?group=${encodeURIComponent(selected)}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-cyan-400/35 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20"
            >
              Request {selected}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3D Group Picker */}
          <TiltCard3D glowColor="red" className="lg:col-span-5 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Select 3D Blood Group Element</h3>
            <div className="grid grid-cols-4 gap-3">
              {BLOOD_GROUPS.map((group) => {
                const isSelected = group === selected;
                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setSelected(group)}
                    className={`neo-3d-chip py-3.5 rounded-xl font-extrabold text-base border cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      isSelected
                        ? 'bg-gradient-to-br from-red-600 via-red-700 to-rose-900 text-white border-red-400 neo-glow-red'
                        : 'bg-slate-900/80 text-slate-200 border-slate-700/80 hover:border-cyan-400/60 hover:text-cyan-200'
                    }`}
                  >
                    <Droplet
                      className={`h-3.5 w-3.5 ${isSelected ? 'text-cyan-300 fill-current' : 'text-red-400'}`}
                    />
                    <span>{group}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Droplet className="h-4 w-4 text-red-400 fill-current" />
                <span className="text-sm font-bold text-white">
                  Group {activeInfo.group} Overview
                </span>
                {activeInfo.badge && (
                  <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                    {activeInfo.badge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activeInfo.clinicalSummary}
              </p>
            </div>
          </TiltCard3D>

          {/* Compatibility Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <TiltCard3D glowColor="red" className="p-6 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                  If Patient Needs {selected}
                </p>
                <h3 className="text-lg font-bold text-white mt-1">Can Receive RBCs From</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeInfo.canReceiveFrom.map((group) => (
                  <span
                    key={group}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold bg-red-500/15 text-red-100 border border-red-400/35"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    {group}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Our donor matcher prioritizes exact {selected} matches first, then compatible
                alternative red-cell donor groups.
              </p>
            </TiltCard3D>

            <TiltCard3D glowColor="cyan" className="p-6 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  If Donor Is {selected}
                </p>
                <h3 className="text-lg font-bold text-white mt-1">Can Donate RBCs To</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeInfo.canDonateTo.map((group) => (
                  <span
                    key={group}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold bg-cyan-500/15 text-cyan-100 border border-cyan-400/35"
                  >
                    <Check className="h-3.5 w-3.5 text-cyan-300" />
                    {group}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Donors with group {selected} are automatically matched for requests compatible with
                these recipient groups when marked Available.
              </p>
            </TiltCard3D>

            {/* Full Interactive Matrix */}
            <div className="sm:col-span-2 rounded-2xl neo-glass overflow-hidden">
              <div className="px-5 py-3 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  All 8 Blood Groups Quick Reference
                </span>
                <span className="text-[11px] text-slate-400">Click any row to inspect</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Recipient</th>
                      <th className="py-2.5 px-4 font-semibold">Compatible Donor RBCs</th>
                      <th className="py-2.5 px-4 font-semibold">Can Donate To</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {BLOOD_GROUPS.map((group) => {
                      const row = BLOOD_COMPATIBILITY[group];
                      const active = group === selected;
                      return (
                        <tr
                          key={group}
                          onClick={() => setSelected(group)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-red-500/15' : 'hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-2.5 px-4 font-bold text-red-300">{group}</td>
                          <td className="py-2.5 px-4 text-slate-200 font-medium">
                            {row.canReceiveFrom.join(', ')}
                          </td>
                          <td className="py-2.5 px-4 text-slate-400">{row.canDonateTo.join(', ')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <MedicalNotice compact />
      </div>
    </section>
  );
}
