import { describe, it, expect } from 'vitest'
import { parseQuickAdd as p } from './parse'

const now = new Date(2026, 11, 17, 10) // Thursday, 17/12/2026

describe('parseQuickAdd', () => {
  it('plain text stays as it is', () => expect(p('Pagar luz', now)).toEqual({ title: 'Pagar luz' }))
  it('hoje / amanhã / depois de amanhã', () => {
    expect(p('Pagar luz hoje', now)).toEqual({ title: 'Pagar luz', day: '2026-12-17' })
    expect(p('pagar luz amanhã', now)).toEqual({ title: 'pagar luz', day: '2026-12-18' })
    expect(p('Pagar luz depois de amanhã', now)).toEqual({ title: 'Pagar luz', day: '2026-12-19' })
  })
  it('hours in several spellings', () => {
    expect(p('Dentista amanhã 14h', now)).toMatchObject({ title: 'Dentista', time: '14:00' })
    expect(p('Dentista 14h30', now)).toMatchObject({ time: '14:30' })
    expect(p('Dentista às 9:15', now)).toMatchObject({ title: 'Dentista', time: '09:15' })
    expect(p('Dentista às 9', now)).toMatchObject({ title: 'Dentista', time: '09:00' })
  })
  it('weekday names point to the next one', () => {
    expect(p('Reunião na sexta 10h', now)).toEqual({ title: 'Reunião', day: '2026-12-18', time: '10:00' })
    expect(p('Mercado sábado', now)).toMatchObject({ title: 'Mercado', day: '2026-12-19' })
    expect(p('Planilha quinta', now)).toMatchObject({ day: '2026-12-24' })
    expect(p('Ligar segunda-feira', now)).toMatchObject({ day: '2026-12-21' })
  })
  it('short weekday names only count after na/no', () => {
    expect(p('ter reunião com a equipe', now)).toEqual({ title: 'ter reunião com a equipe' })
    expect(p('Dom Casmurro', now)).toEqual({ title: 'Dom Casmurro' })
    expect(p('Reunião na qua', now)).toMatchObject({ title: 'Reunião', day: '2026-12-23' })
  })
  it('dates: dia 20 and 20/12', () => {
    expect(p('Aluguel dia 20', now)).toMatchObject({ title: 'Aluguel', day: '2026-12-20' })
    expect(p('Aluguel dia 5', now)).toMatchObject({ day: '2027-01-05' })
    expect(p('Prova 05/01', now)).toMatchObject({ title: 'Prova', day: '2027-01-05' })
    expect(p('Prova 30/12/2026', now)).toMatchObject({ day: '2026-12-30' })
    expect(p('Prova 31/02', now)).toEqual({ title: 'Prova 31/02' })
  })
  it('repeats', () => {
    expect(p('Academia toda segunda, quarta e sexta 7h', now)).toEqual({
      title: 'Academia',
      repeat: [0, 2, 4],
      time: '07:00'
    })
    expect(p('Remédio todo dia 8h', now)).toMatchObject({ title: 'Remédio', repeat: [0, 1, 2, 3, 4, 5, 6] })
    expect(p('Remédio todos os dias', now)).toMatchObject({ repeat: [0, 1, 2, 3, 4, 5, 6] })
    expect(p('Emails dias úteis', now)).toMatchObject({ title: 'Emails', repeat: [0, 1, 2, 3, 4] })
    expect(p('Feira toda semana', now)).toMatchObject({ title: 'Feira', repeat: [3] })
    expect(p('Inglês toda ter e qui', now)).toMatchObject({ title: 'Inglês', repeat: [1, 3] })
  })
  it('numbers in a title are not hours', () => {
    expect(p('Ler 3 capítulos', now)).toEqual({ title: 'Ler 3 capítulos' })
    expect(p('Ir até a 5ª avenida', now)).toEqual({ title: 'Ir até a 5ª avenida' })
  })
  it('only date words: the text is kept as written', () =>
    expect(p('amanhã', now)).toEqual({ title: 'amanhã' }))
})
