import React from "react";

export function Card({ className = "", children }) {
  return (
    <div className={`bg-white border border-[#E2E8F0] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.05)] p-4 sm:p-6 min-w-0 ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, icon: Icon, right }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#E2E8F0] pb-4 mb-5">
      <div className="flex items-start gap-2.5">
        {Icon && <Icon className="w-5 h-5 text-[#0F3D5E] shrink-0 mt-0.5" aria-hidden="true" />}
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#0F172A] leading-snug">{title}</h2>
          {description && <p className="text-sm text-[#475569] mt-0.5">{description}</p>}
        </div>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

export function KpiCard({ label, value, sub, accent = "navy" }) {
  const accentColor = {
    navy: "text-[#0F3D5E]",
    teal: "text-[#0F766E]",
    amber: "text-[#92400E]",
    crimson: "text-[#991B1B]",
  }[accent] || "text-[#0F3D5E]";

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.05)] p-4 sm:p-6 flex flex-col justify-between min-w-0">
      <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">{label}</span>
      <span className={`text-2xl sm:text-3xl font-bold mt-2 tabular-nums ${accentColor}`}>{value}</span>
      {sub && <span className="text-xs text-[#475569] mt-2 leading-relaxed">{sub}</span>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }) {
  const styles = {
    neutral: "bg-slate-100 text-[#0F172A] border-slate-300",
    navy: "bg-[#0F3D5E]/10 text-[#0F3D5E] border-[#0F3D5E]/25",
    teal: "bg-[#0D9488]/10 text-[#0F766E] border-[#0D9488]/25",
    amber: "bg-[#B45309]/10 text-[#92400E] border-[#B45309]/30",
    crimson: "bg-[#991B1B]/10 text-[#991B1B] border-[#991B1B]/30",
  }[tone];

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles}`}>
      {children}
    </span>
  );
}

export function ChartSource() {
  return (
    <p className="text-xs text-[#475569] italic mt-3 text-right">
      Fuente: Elaboración propia con base en DANE – ECV 2025.
    </p>
  );
}
