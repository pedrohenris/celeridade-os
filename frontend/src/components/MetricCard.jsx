// Card de métrica — usado no dashboard
// Props: label, value, accent ("blue"|"yellow"|"green"|"red"), delta (string opcional), positive (bool)
export default function MetricCard({
  label,
  value,
  accent = 'blue',
  delta,
  positive = true,
  hint,
}) {
  const accentBar = {
    blue: 'bg-blue',
    yellow: 'bg-yellow',
    green: 'bg-green',
    red: 'bg-red',
  }[accent]

  // yellow usa amber-700 (#B45309) para garantir contraste AA no fundo branco
  const valueColor = {
    blue: 'text-blue',
    yellow: '',
    green: 'text-green',
    red: 'text-red',
  }[accent]

  const valueStyle = accent === 'yellow' ? { color: '#B45309' } : {}

  return (
    <div className="card relative overflow-hidden p-5">
      {/* linha de acento no topo */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${accentBar}`} />

      <div className="flex items-start justify-between">
        <div className="label-uppercase">{label}</div>
        {delta && (
          <span
            className={[
              'badge',
              positive ? 'bg-green/15 text-green' : 'bg-red/15 text-red',
            ].join(' ')}
          >
            {delta}
          </span>
        )}
      </div>

      <div
        className={`mt-3 font-display font-extrabold text-[24px] sm:text-[28px] lg:text-[32px] leading-tight break-words tabular-nums ${valueColor}`}
        style={valueStyle}
      >
        {value}
      </div>

      {hint && <div className="mt-2 text-[12px] text-gray">{hint}</div>}
    </div>
  )
}
