// Logo de barras. «pulso» cambia para repetir el salto de las barras (por ejemplo, al teclear en el login).
export default function Marca({ tam = 44, pulso = 0, animada = false }) {
  return (
    <span className={`marca${animada ? ' marca-animada' : ''}`} style={{ '--tam': `${tam}px` }} aria-hidden="true">
      <span key={pulso} className="marca-barras">
        <i style={{ '--h': 0.38, '--i': 0 }} /><i style={{ '--h': 0.62, '--i': 1 }} /><i style={{ '--h': 1, '--i': 2 }} /><i style={{ '--h': 0.76, '--i': 3 }} /><i style={{ '--h': 0.46, '--i': 4 }} />
      </span>
    </span>
  );
}
