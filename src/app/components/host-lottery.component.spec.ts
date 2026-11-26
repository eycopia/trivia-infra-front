import { SimpleChange } from '@angular/core';
import { HostLotteryComponent } from './host-lottery.component';

describe('HostLotteryComponent: palomitas del sorteo', () => {
  const players = (n: number, prefix = 'P') =>
    Array.from({ length: n }, (_, i) => ({ name: `${prefix}${i}`, avatar: '🐶' }));

  function start(c: HostLotteryComponent) {
    c.lotteryState = 'RUNNING';
    c.ngOnChanges({ lotteryState: new SimpleChange('WAITING', 'RUNNING', false) });
  }

  /** Simula que todas las palomitas terminan un salto; devuelve los nombres mostrados */
  function cycleAll(c: HostLotteryComponent, rounds: number): Set<string> {
    const seen = new Set(c.kernels.map(k => k.name));
    for (let r = 0; r < rounds; r++) {
      for (const k of c.kernels) {
        c.onKernelCycle(k);
        seen.add(k.name);
      }
    }
    return seen;
  }

  let c: HostLotteryComponent;
  beforeEach(() => c = new HostLotteryComponent());
  afterEach(() => c.ngOnDestroy());

  it('con más de 200 inscritos, todos terminan apareciendo (incluidos los últimos)', () => {
    c.allPlayersForLottery = players(350);
    start(c);
    expect(c.kernels.length).toBe(200);
    const seen = cycleAll(c, 1);
    expect(seen.size).toBe(350);
    expect(seen.has('P349')).toBeTrue();
  });

  it('quien llega en la lista definitiva sale en el siguiente salto', () => {
    c.allPlayersForLottery = players(250);
    start(c);
    cycleAll(c, 1); // ya salieron todos

    const late = { name: 'TARDE', avatar: '🦊' };
    c.allPlayersForLottery = [...players(250), late];
    c.ngOnChanges({ allPlayersForLottery: new SimpleChange(null, c.allPlayersForLottery, false) });

    c.onKernelCycle(c.kernels[0]);
    expect(c.kernels[0].name).toBe('TARDE');
  });

  it('con pocos jugadores repite nombres hasta llenar la pantalla', () => {
    c.allPlayersForLottery = players(5);
    start(c);
    expect(c.kernels.length).toBe(30);
    expect(new Set(c.kernels.map(k => k.name)).size).toBe(5);
  });

  it('nombres y avatares repetidos no generan claves duplicadas', () => {
    c.allPlayersForLottery = [{ name: 'ANA', avatar: '🐶' }, { name: 'ANA', avatar: '🐶' }];
    start(c);
    const slots = c.kernels.map(k => k.slot);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('con 2 jugadores, quien se une durante la animación aparece en el siguiente salto', () => {
    c.allPlayersForLottery = players(1);
    start(c);
    expect(c.kernels.every(k => k.name === 'P0')).toBeTrue();

    c.allPlayersForLottery = [...players(1), { name: 'TARDE', avatar: '🦊' }];
    c.ngOnChanges({ allPlayersForLottery: new SimpleChange(null, c.allPlayersForLottery, false) });

    c.onKernelCycle(c.kernels[0]);
    expect(c.kernels[0].name).toBe('TARDE');
  });
});
