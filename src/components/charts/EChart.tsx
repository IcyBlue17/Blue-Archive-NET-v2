/* eslint-disable react-refresh/only-export-components -- the chart palette hook lives next to the chart */
import { lazy, Suspense, useMemo } from 'react'
import type { EChartProps } from './EChartImpl'
import { useTheme } from '@/lib/theme'

export interface ChartPalette {
  dark: boolean
  text: string
  subtle: string
  grid: string
  surface: string
  empty: string
  tooltipBg: string
  tooltipBorder: string
}

/** Colours that follow the site's light / dark tokens (index.css). */
export function useChartPalette(): ChartPalette {
  const { resolved } = useTheme()
  return useMemo(
    () =>
      resolved === 'dark'
        ? {
            dark: true,
            text: '#fafafa',
            subtle: '#a1a1aa',
            grid: 'rgba(255,255,255,0.08)',
            surface: '#111113',
            empty: '#1f1f23',
            tooltipBg: '#1c1c20',
            tooltipBorder: '#3f3f46',
          }
        : {
            dark: false,
            text: '#09090b',
            subtle: '#71717a',
            grid: 'rgba(0,0,0,0.07)',
            surface: '#ffffff',
            empty: '#f4f4f5',
            tooltipBg: '#ffffff',
            tooltipBorder: '#e4e4e7',
          },
    [resolved],
  )
}

export function tooltipBase(p: ChartPalette) {
  return {
    backgroundColor: p.tooltipBg,
    borderColor: p.tooltipBorder,
    borderWidth: 1,
    padding: [6, 10] as [number, number],
    textStyle: { color: p.text, fontSize: 12 },
    extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.12);',
  }
}

const EChartImpl = lazy(() => import('./EChartImpl'))

/** ECharts (loaded on first use, in its own chunk) with the site's defaults. */
export function EChart(props: EChartProps) {
  return (
    <Suspense fallback={<div style={{ height: props.height }} className="animate-pulse rounded-lg bg-surface-subtle" />}>
      <EChartImpl {...props} />
    </Suspense>
  )
}
