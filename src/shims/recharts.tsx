import React, {
  Children,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

type Datum = Record<string, any>;

interface ChartMargin {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface ResponsiveContainerProps {
  width?: number | string;
  height?: number | string;
  minWidth?: number;
  minHeight?: number;
  aspect?: number;
  children?: React.ReactNode;
}

export const ResponsiveContainer: React.FC<ResponsiveContainerProps> = ({
  width = '100%',
  height = '100%',
  minWidth,
  minHeight,
  children,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 420, h: 200 });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const child = Children.toArray(children)[0];
  return (
    <div
      ref={hostRef}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        minWidth,
        minHeight,
        position: 'relative',
      }}
    >
      {isValidElement(child)
        ? React.cloneElement(child as React.ReactElement<any>, {
            width: size.w,
            height: size.h,
          })
        : child}
    </div>
  );
};

// Marker child components — inspected by the parent chart
export const XAxis: React.FC<Record<string, any>> = () => null;
XAxis.displayName = 'XAxis';

export const YAxis: React.FC<Record<string, any>> = () => null;
YAxis.displayName = 'YAxis';

export const CartesianGrid: React.FC<Record<string, any>> = () => null;
CartesianGrid.displayName = 'CartesianGrid';

export interface TooltipProps {
  formatter?: (value: any, name: any, item: any) => any;
  labelFormatter?: (label: any, payload?: any[]) => any;
  contentStyle?: React.CSSProperties;
  itemStyle?: React.CSSProperties;
  labelStyle?: React.CSSProperties;
  cursor?: any;
  [key: string]: any;
}

export const Tooltip: React.FC<TooltipProps> = () => null;
Tooltip.displayName = 'Tooltip';

export const Legend: React.FC<Record<string, any>> = () => null;
Legend.displayName = 'Legend';

export const Area: React.FC<Record<string, any>> = () => null;
Area.displayName = 'Area';

export const Bar: React.FC<Record<string, any>> = () => null;
Bar.displayName = 'Bar';

export const Line: React.FC<Record<string, any>> = () => null;
Line.displayName = 'Line';

export const Cell: React.FC<Record<string, any>> = () => null;
Cell.displayName = 'Cell';

interface ChartProps {
  data?: Datum[];
  width?: number;
  height?: number;
  layout?: 'horizontal' | 'vertical';
  margin?: ChartMargin;
  children?: React.ReactNode;
}

function niceMax(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(val)));
  const norm = val / pow;
  const step = norm <= 1.2 ? 1.2 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return step * pow;
}

function formatTickVal(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return String(Math.round(v));
}

function buildSmoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const BaseChart: React.FC<ChartProps> = ({
  data = [],
  width = 420,
  height = 200,
  layout = 'horizontal',
  margin,
  children,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const parsed = useMemo(() => {
    const areas: any[] = [];
    const bars: any[] = [];
    const lines: any[] = [];
    const defsNodes: React.ReactNode[] = [];
    let xAxis: any = null;
    let yAxis: any = null;
    let grid: any = null;
    let tooltip: any = null;
    let legend: any = null;

    Children.forEach(children, (child) => {
      if (!isValidElement(child)) return;
      const type: any = child.type;
      const name = type?.displayName || (typeof type === 'string' ? type : '');
      const props: any = child.props || {};
      if (name === 'defs') {
        defsNodes.push(child);
      } else if (name === 'XAxis') {
        xAxis = props;
      } else if (name === 'YAxis') {
        yAxis = props;
      } else if (name === 'CartesianGrid') {
        grid = props;
      } else if (name === 'Tooltip') {
        tooltip = props;
      } else if (name === 'Legend') {
        legend = props;
      } else if (name === 'Area') {
        areas.push(props);
      } else if (name === 'Bar') {
        const cellFills: string[] = [];
        Children.forEach(props.children, (c) => {
          if (isValidElement(c) && (c.props as any)?.fill) {
            cellFills.push((c.props as any).fill);
          }
        });
        bars.push({ ...props, cellFills });
      } else if (name === 'Line') {
        lines.push(props);
      }
    });

    return { areas, bars, lines, defsNodes, xAxis, yAxis, grid, tooltip, legend };
  }, [children]);

  const isVertical = layout === 'vertical';
  const legendH = parsed.legend ? 22 : 0;
  const padTop = Math.max(8, (margin?.top ?? 8) + 2);
  const padRight = Math.max(12, margin?.right ?? 12);
  const padBottom = Math.max(24, (margin?.bottom ?? 4) + 22 + legendH);
  const yAxisW = isVertical
    ? Math.max(76, Math.min(130, Number(parsed.yAxis?.width ?? 96)))
    : Math.max(30, 42 + Math.min(0, margin?.left ?? 0));
  const padLeft = Math.max(26, yAxisW);

  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);

  const series = useMemo(
    () => [
      ...parsed.bars.map((b) => ({ kind: 'bar' as const, ...b })),
      ...parsed.areas.map((a) => ({ kind: 'area' as const, ...a })),
      ...parsed.lines.map((l) => ({ kind: 'line' as const, ...l })),
    ],
    [parsed.bars, parsed.areas, parsed.lines]
  );

  // Compute max numeric value (respecting stacked bars)
  const maxVal = useMemo(() => {
    let m = 0;
    for (const row of data) {
      const stackSums: Record<string, number> = {};
      for (const s of series) {
        const v = Number(row?.[s.dataKey] ?? 0);
        if (!Number.isFinite(v)) continue;
        if (s.kind === 'bar' && s.stackId) {
          stackSums[s.stackId] = (stackSums[s.stackId] ?? 0) + Math.max(0, v);
          if (stackSums[s.stackId] > m) m = stackSums[s.stackId];
        } else if (v > m) {
          m = v;
        }
      }
    }
    return niceMax(m);
  }, [data, series]);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);
  const categoryKey = isVertical
    ? parsed.yAxis?.dataKey || 'name'
    : parsed.xAxis?.dataKey || 'name';

  const count = Math.max(1, data.length);
  const bandStep = (isVertical ? plotH : plotW) / count;

  // Group bars by stackId so grouped vs stacked bars position cleanly
  const barGroups = useMemo(() => {
    const keys: string[] = [];
    const byKey = new Map<string, any[]>();
    parsed.bars.forEach((b, i) => {
      const k = b.stackId ? `stack:${b.stackId}` : `single:${i}`;
      if (!byKey.has(k)) {
        keys.push(k);
        byKey.set(k, []);
      }
      byKey.get(k)!.push(b);
    });
    return keys.map((k) => byKey.get(k)!);
  }, [parsed.bars]);

  const xTickFontSize = Number(parsed.xAxis?.tick?.fontSize ?? 10);
  const xTickFill = parsed.xAxis?.tick?.fill ?? '#64748B';
  const yTickFontSize = Number(parsed.yAxis?.tick?.fontSize ?? 10);
  const yTickFill = parsed.yAxis?.tick?.fill ?? '#64748B';
  const gridStroke = parsed.grid?.stroke ?? 'rgba(15, 23, 42, 0.08)';
  const gridDash = parsed.grid?.strokeDasharray ?? '3 3';

  const hoveredRow = hoverIdx !== null ? data[hoverIdx] : null;
  const labelEvery = Math.max(1, Math.ceil(count / Math.max(3, Math.floor(plotW / 54))));

  return (
    <div
      style={{ width, height, position: 'relative' }}
      onMouseLeave={() => setHoverIdx(null)}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        {parsed.defsNodes}

        {/* Grid lines */}
        {parsed.grid &&
          ticks.map((tv, i) =>
            isVertical ? (
              <line
                key={i}
                x1={padLeft + (tv / maxVal) * plotW}
                y1={padTop}
                x2={padLeft + (tv / maxVal) * plotW}
                y2={padTop + plotH}
                stroke={gridStroke}
                strokeDasharray={gridDash}
              />
            ) : (
              <line
                key={i}
                x1={padLeft}
                y1={padTop + plotH - (tv / maxVal) * plotH}
                x2={padLeft + plotW}
                y2={padTop + plotH - (tv / maxVal) * plotH}
                stroke={gridStroke}
                strokeDasharray={gridDash}
              />
            )
          )}

        {/* Numeric axis ticks */}
        {ticks.map((tv, i) =>
          isVertical ? (
            <text
              key={i}
              x={padLeft + (tv / maxVal) * plotW}
              y={padTop + plotH + 14}
              textAnchor="middle"
              fontSize={xTickFontSize}
              fill={xTickFill}
            >
              {formatTickVal(tv)}
            </text>
          ) : (
            <text
              key={i}
              x={padLeft - 6}
              y={padTop + plotH - (tv / maxVal) * plotH + 3.5}
              textAnchor="end"
              fontSize={yTickFontSize}
              fill={yTickFill}
            >
              {parsed.yAxis?.tickFormatter
                ? parsed.yAxis.tickFormatter(tv)
                : formatTickVal(tv)}
            </text>
          )
        )}

        {/* Category axis labels */}
        {data.map((row, idx) => {
          const rawLabel = String(row?.[categoryKey] ?? '');
          if (isVertical) {
            const cy = padTop + idx * bandStep + bandStep / 2;
            const clipped = rawLabel.length > 15 ? `${rawLabel.slice(0, 14)}…` : rawLabel;
            return (
              <text
                key={idx}
                x={padLeft - 8}
                y={cy + 3.5}
                textAnchor="end"
                fontSize={yTickFontSize}
                fontWeight={parsed.yAxis?.tick?.fontWeight ?? 500}
                fill={yTickFill}
              >
                {clipped}
              </text>
            );
          }
          if (idx % labelEvery !== 0 && idx !== count - 1) return null;
          const cx = padLeft + idx * bandStep + bandStep / 2;
          return (
            <text
              key={idx}
              x={cx}
              y={padTop + plotH + 15}
              textAnchor="middle"
              fontSize={xTickFontSize}
              fill={xTickFill}
            >
              {rawLabel.length > 10 ? `${rawLabel.slice(0, 9)}…` : rawLabel}
            </text>
          );
        })}

        {/* Hover highlight band */}
        {hoverIdx !== null &&
          (isVertical ? (
            <rect
              x={padLeft}
              y={padTop + hoverIdx * bandStep}
              width={plotW}
              height={bandStep}
              fill="rgba(15, 23, 42, 0.04)"
              rx={4}
            />
          ) : (
            <rect
              x={padLeft + hoverIdx * bandStep}
              y={padTop}
              width={bandStep}
              height={plotH}
              fill="rgba(15, 23, 42, 0.04)"
              rx={4}
            />
          ))}

        {/* Bars */}
        {barGroups.length > 0 &&
          data.map((row, rowIdx) => {
            const groupSlot = Math.max(4, bandStep * 0.72);
            const singleW = groupSlot / barGroups.length;
            const groupStart = rowIdx * bandStep + (bandStep - groupSlot) / 2;
            return barGroups.map((group, gIdx) => {
              let acc = 0;
              return group.map((b, bIdx) => {
                const v = Math.max(0, Number(row?.[b.dataKey] ?? 0));
                const fill = b.cellFills?.[rowIdx] || b.fill || '#1F7BF5';
                const radius = Array.isArray(b.radius) ? Math.max(...b.radius) : Number(b.radius ?? 0);
                if (isVertical) {
                  const x = padLeft + (acc / maxVal) * plotW;
                  const w = Math.max(0, (v / maxVal) * plotW);
                  const y = padTop + groupStart + gIdx * singleW;
                  acc += v;
                  return (
                    <rect
                      key={`${rowIdx}-${gIdx}-${bIdx}`}
                      x={x}
                      y={y}
                      width={w}
                      height={Math.max(3, singleW - 2)}
                      rx={Math.min(radius, 6)}
                      fill={fill}
                    />
                  );
                }
                const h = Math.max(0, (v / maxVal) * plotH);
                const y = padTop + plotH - ((acc + v) / maxVal) * plotH;
                const x = padLeft + groupStart + gIdx * singleW;
                acc += v;
                return (
                  <rect
                    key={`${rowIdx}-${gIdx}-${bIdx}`}
                    x={x}
                    y={y}
                    width={Math.max(3, singleW - 2)}
                    height={h}
                    rx={Math.min(radius, 5)}
                    fill={fill}
                  />
                );
              });
            });
          })}

        {/* Areas */}
        {!isVertical &&
          parsed.areas.map((a, aIdx) => {
            const pts = data.map((row, idx) => ({
              x: padLeft + (count === 1 ? plotW / 2 : (idx / (count - 1)) * plotW),
              y: padTop + plotH - (Math.max(0, Number(row?.[a.dataKey] ?? 0)) / maxVal) * plotH,
            }));
            if (pts.length === 0) return null;
            const linePath = buildSmoothPath(pts);
            const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
            return (
              <g key={`area-${aIdx}`}>
                <path
                  d={areaPath}
                  fill={a.fill || a.stroke || '#1F7BF5'}
                  fillOpacity={a.fillOpacity ?? (String(a.fill || '').startsWith('url(') ? 1 : 0.22)}
                />
                <path
                  d={linePath}
                  fill="none"
                  stroke={a.stroke || '#1F7BF5'}
                  strokeWidth={a.strokeWidth ?? 2}
                />
              </g>
            );
          })}

        {/* Lines */}
        {!isVertical &&
          parsed.lines.map((l, lIdx) => {
            const pts = data.map((row, idx) => ({
              x: padLeft + idx * bandStep + bandStep / 2,
              y: padTop + plotH - (Math.max(0, Number(row?.[l.dataKey] ?? 0)) / maxVal) * plotH,
            }));
            if (pts.length === 0) return null;
            const linePath = buildSmoothPath(pts);
            return (
              <g key={`line-${lIdx}`}>
                <path
                  d={linePath}
                  fill="none"
                  stroke={l.stroke || '#12856D'}
                  strokeWidth={l.strokeWidth ?? 2}
                />
                {l.dot !== false &&
                  pts.map((pt, i) => (
                    <circle
                      key={i}
                      cx={pt.x}
                      cy={pt.y}
                      r={hoverIdx === i ? 4 : 2.5}
                      fill={l.stroke || '#12856D'}
                    />
                  ))}
              </g>
            );
          })}

        {/* Invisible interactive hover zones */}
        {data.map((_, idx) =>
          isVertical ? (
            <rect
              key={`hit-${idx}`}
              x={padLeft}
              y={padTop + idx * bandStep}
              width={plotW}
              height={bandStep}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            />
          ) : (
            <rect
              key={`hit-${idx}`}
              x={padLeft + idx * bandStep}
              y={padTop}
              width={bandStep}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            />
          )
        )}
      </svg>

      {/* Legend */}
      {parsed.legend && series.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 2,
            left: padLeft,
            right: padRight,
            display: 'flex',
            justifyContent: 'center',
            gap: 12,
            fontSize: 10,
            color: '#64748B',
            pointerEvents: 'none',
          }}
        >
          {series.map((s, idx) => (
            <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background:
                    s.stroke ||
                    (String(s.fill || '').startsWith('url(') ? '#1F7BF5' : s.fill) ||
                    '#1F7BF5',
                }}
              />
              <span>{s.name || s.dataKey}</span>
            </span>
          ))}
        </div>
      )}

      {/* Interactive Tooltip */}
      {parsed.tooltip && hoveredRow && hoverIdx !== null && (
        <div
          style={{
            position: 'absolute',
            top: 6,
            left:
              hoverIdx > count / 2
                ? Math.max(8, padLeft + 6)
                : undefined,
            right: hoverIdx <= count / 2 ? Math.max(8, padRight + 6) : undefined,
            pointerEvents: 'none',
            zIndex: 20,
            padding: '6px 10px',
            borderRadius: 10,
            fontSize: 11,
            background: 'rgba(255,255,255,0.96)',
            border: '1px solid rgba(15,23,42,0.12)',
            boxShadow: '0 8px 20px rgba(15,23,42,0.12)',
            color: '#141B27',
            ...(parsed.tooltip.contentStyle || {}),
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 2 }}>
            {String(hoveredRow?.[categoryKey] ?? '')}
          </div>
          {series.map((s, idx) => {
            const rawVal = hoveredRow?.[s.dataKey];
            const color =
              s.cellFills?.[hoverIdx] ||
              s.stroke ||
              (String(s.fill || '').startsWith('url(') ? '#1F7BF5' : s.fill) ||
              '#1F7BF5';
            const displayVal =
              typeof parsed.tooltip.formatter === 'function'
                ? parsed.tooltip.formatter(rawVal, s.name || s.dataKey)
                : typeof rawVal === 'number'
                ? rawVal.toLocaleString()
                : String(rawVal ?? '');
            const formatted = Array.isArray(displayVal) ? displayVal[0] : displayVal;
            const formattedLabel = Array.isArray(displayVal)
              ? displayVal[1]
              : s.name || s.dataKey;
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 99,
                      background: color,
                    }}
                  />
                  <span>{formattedLabel}</span>
                </span>
                <span style={{ fontWeight: 700 }}>{formatted}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AreaChart: React.FC<ChartProps> = (props) => <BaseChart {...props} />;
export const BarChart: React.FC<ChartProps> = (props) => <BaseChart {...props} />;
export const ComposedChart: React.FC<ChartProps> = (props) => <BaseChart {...props} />;
