import { idsQueAdministran, permisosDeFichaje } from './aprobacionFichaje';

const adminsEquipo = idsQueAdministran({ creadoPor: 'dt', administradores: [{ _id: 'ayudante' }] });
const adminsJugador = idsQueAdministran({ creadoPor: 'ana', administradores: ['ana', { id: 'tutor' }] });
const ver = (id: string, creadoPor: string | { _id: string }, tipo = 'jugador-equipo-crear', rol?: string) => {
  const p = permisosDeFichaje({ tipo, creadoPor, adminsEquipo, adminsJugador, usuario: { id, rol } });
  return p.puedeResponder ? 'responde' : p.puedeCancelar ? 'cancela' : 'nada';
};

it('junta a quien creó y a los administradores, vengan como id o como objeto', () => {
  expect(adminsEquipo).toEqual(['dt', 'ayudante']);
  expect(adminsJugador).toEqual(['ana', 'tutor']);
});

it('si lo pidió el jugador responde cualquiera del equipo, y del lado del jugador se puede cancelar', () => {
  expect(['dt', 'ayudante', 'ana', 'tutor', 'otro'].map((u) => ver(u, { _id: 'ana' })))
    .toEqual(['responde', 'responde', 'cancela', 'cancela', 'nada']);
});

it('si lo mandó el equipo responde el jugador', () => {
  expect(['ana', 'tutor', 'dt', 'ayudante'].map((u) => ver(u, 'dt'))).toEqual(['responde', 'responde', 'cancela', 'cancela']);
});

it('en bajas y cambios responde el otro lado, y sólo quien lo pidió puede cancelar', () => {
  expect(['dt', 'ana', 'tutor'].map((u) => ver(u, 'ana', 'jugador-equipo-eliminar'))).toEqual(['responde', 'cancela', 'nada']);
});

it('Overtime responde todo salvo lo propio', () => {
  expect(ver('root', 'ana', 'jugador-equipo-editar', 'admin')).toBe('responde');
  expect(ver('root', 'root', 'jugador-equipo-crear', 'admin')).toBe('cancela');
});
