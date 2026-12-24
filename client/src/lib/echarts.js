// ECharts con solo lo que se usa: el resto no entra en el paquete.
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart, GaugeChart, ScatterChart, HeatmapChart, FunnelChart, RadarChart, TreemapChart, CandlestickChart, SankeyChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent, RadarComponent, MarkLineComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { LabelLayout } from 'echarts/features';

echarts.use([
  BarChart, LineChart, PieChart, GaugeChart, ScatterChart, HeatmapChart, FunnelChart, RadarChart, TreemapChart, CandlestickChart, SankeyChart,
  GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent, RadarComponent, MarkLineComponent, CanvasRenderer, LabelLayout,
]);

export default echarts;
