import { useEffect, useRef } from 'react';
import echarts from '../lib/echarts.js';

// Dibuja una opción de ECharts y se ajusta sola al tamaño de su caja.
export default function Grafico({ opcion }) {
  const caja = useRef(null);
  const grafico = useRef(null);

  useEffect(() => {
    const el = caja.current;
    const instancia = echarts.init(el, null, { renderer: 'canvas' });
    grafico.current = instancia;
    const observador = new ResizeObserver(() => instancia.resize());
    observador.observe(el);
    return () => { observador.disconnect(); instancia.dispose(); grafico.current = null; };
  }, []);

  useEffect(() => { grafico.current?.setOption(opcion, true); }, [opcion]);

  return <div ref={caja} className="grafico" />;
}
