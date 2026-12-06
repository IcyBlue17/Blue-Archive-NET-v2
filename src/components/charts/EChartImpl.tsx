import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts'
import {
  CalendarComponent,
  DataZoomComponent,
  GridComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import { cn } from '@/lib/cn'

// Only the pieces the profile uses, so the chart chunk stays small.
echarts.use([
  LineChart,
  BarChart,
  HeatmapChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  CalendarComponent,
  VisualMapComponent,
  MarkPointComponent,
  MarkLineComponent,
  DataZoomComponent,
  SVGRenderer,
])

export interface EChartProps {
  option: EChartsOption
  height: number | string
  className?: string
  onEvents?: Record<string, (params: unknown) => void>
}

export default function EChartImpl({ option, height, className, onEvents }: EChartProps) {
  return (
    <ReactEChartsCore
      echarts={echarts}
      option={{ backgroundColor: 'transparent', animationDuration: 500, ...option }}
      notMerge
      lazyUpdate
      opts={{ renderer: 'svg' }}
      style={{ height, width: '100%' }}
      className={cn('select-none', className)}
      onEvents={onEvents}
    />
  )
}
