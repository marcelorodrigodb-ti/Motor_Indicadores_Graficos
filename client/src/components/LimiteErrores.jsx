import { Component } from 'react';

const esDeCarga = (e) => /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoad|error loading dynamically/i.test(String(e?.message || e));

// Si una pantalla no carga (casi siempre porque hay una versión nueva del sistema y la pestaña tenía la anterior),
// se recarga sola una vez; si sigue fallando, se avisa con un botón en vez de dejar la página en blanco.
export default class LimiteErrores extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    if (esDeCarga(error) && !sessionStorage.getItem('mg-recarga')) {
      sessionStorage.setItem('mg-recarga', String(Date.now()));
      location.reload();
    }
  }
  componentDidMount() { setTimeout(() => sessionStorage.removeItem('mg-recarga'), 10000); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="centrado" role="alert" style={{ flexDirection: 'column', gap: 12, textAlign: 'center' }}>
        <strong>{esDeCarga(this.state.error) ? 'Hay una versión nueva del sistema.' : 'Algo salió mal al mostrar esta pantalla.'}</strong>
        <span className="ayuda">Recarga la página para continuar.</span>
        <button className="btn btn-primario" onClick={() => location.reload()}>Recargar</button>
      </div>
    );
  }
}
