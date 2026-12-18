import React from 'react'

type Props = {
  jugador: { nombre: string; apellido: string; numero: string; foto?: string | null }
  children?: React.ReactNode
}

// Tarjeta grande con el nombre y la foto. Sin foto, muestra el número de camiseta.
export default function Perfil({ jugador, children }: Props){
  return (
    <div className="perfil">
      {jugador.foto
        ? <img className="perfil__foto" src={jugador.foto} alt={`Foto de ${jugador.nombre} ${jugador.apellido}`} />
        : <span className="perfil__numero" aria-hidden="true">{jugador.numero}</span>}
      <div className="perfil__nombre">{jugador.nombre}<br />{jugador.apellido}</div>
      <div className="perfil__pie">{children}</div>
    </div>
  )
}
