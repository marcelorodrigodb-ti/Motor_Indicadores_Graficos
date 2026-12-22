// ECharts con solo lo que se usa: el resto no entra en el paquete.
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart, GaugeChart, ScatterChart, HeatmapChart, FunnelChart, RadarChart, TreemapChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent, RadarComponent, MarkLineComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  BarChart, LineChart, PieChart, GaugeChart, ScatterChart, HeatmapChart, FunnelChart, RadarChart, TreemapChart,
  GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent, RadarComponent, MarkLineComponent, CanvasRenderer,
]);

export default echarts;
