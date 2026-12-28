import {
  diaPartido, esSoloDia, fechaDePartido, fechaDesdeInput, fechaParaGuardar, formatFechaPartido, horaPartido, valorInputPartido,
} from './fechaPartido';

const SOLO_DIA = '2026-11-22T00:00:00.000Z';

describe('partido cargado sólo con el día', () => {
  it('muestra ese día y ninguna hora', () => {
    expect(esSoloDia(SOLO_DIA)).toBe(true);
    expect(diaPartido(SOLO_DIA)).toBe('2026-11-22');
    expect(horaPartido(SOLO_DIA)).toBeUndefined();
    expect(formatFechaPartido(SOLO_DIA)).toMatch(/22/);
    expect(formatFechaPartido(SOLO_DIA)).not.toMatch(/:/);
    expect(fechaDePartido(SOLO_DIA)).toEqual(new Date(2026, 10, 22));
  });

  it('un día suelto no se corre al anterior', () => {
    expect(diaPartido('2026-11-22')).toBe('2026-11-22');
  });

  it('editar otro dato no le inventa una hora', () => {
    expect(fechaDesdeInput(valorInputPartido(SOLO_DIA), SOLO_DIA)).toBeUndefined();
    expect(fechaDesdeInput('2026-11-29T00:00', SOLO_DIA)).toBe('2026-11-29');
  });

  it('se le puede cargar la hora', () => {
    const iso = fechaDesdeInput('2026-11-22T20:30', SOLO_DIA);
    expect([diaPartido(iso), horaPartido(iso)]).toEqual(['2026-11-22', '20:30']);
  });
});

describe('partido con hora', () => {
  it('cualquier hora vuelve igual después de guardarla', () => {
    for (let h = 0; h < 24; h += 1) {
      const hora = `${String(h).padStart(2, '0')}:00`;
      const iso = fechaParaGuardar('2026-11-21', hora);
      expect([diaPartido(iso), horaPartido(iso)]).toEqual(['2026-11-21', hora]);
      expect(valorInputPartido(iso)).toBe(`2026-11-21T${hora}`);
    }
  });

  it('la que cae en medianoche UTC exacta no se confunde con "sin hora"', () => {
    const d = new Date(SOLO_DIA);
    const dos = (n: number) => String(n).padStart(2, '0');
    const iso = fechaParaGuardar(
      `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`, `${dos(d.getHours())}:${dos(d.getMinutes())}`,
    );
    expect(iso).toBe('2026-11-22T00:00:01.000Z');
    expect(esSoloDia(iso)).toBe(false);
  });

  it('sin tocarla no se vuelve a mandar', () => {
    const iso = '2026-11-21T23:30:07.123Z';
    expect(fechaDesdeInput(valorInputPartido(iso), iso)).toBeUndefined();
  });
});

it('sin fecha no rompe', () => {
  expect([diaPartido(undefined), horaPartido(null), valorInputPartido(''), formatFechaPartido('x')]).toEqual(['', undefined, '', 'Sin fecha']);
});
