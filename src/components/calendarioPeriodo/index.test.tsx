import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import moment from 'moment';
import { CalendarioPeriodo } from './index';

describe('CalendarioPeriodo', () => {
  it('sem data escolhida, abre no mês atual com os dias', () => {
    render(<CalendarioPeriodo inicio="" fim="" onChange={vi.fn()} />);
    expect(screen.queryByText(/inv[aá]lid/i)).not.toBeInTheDocument();
    expect(screen.getByText(moment().format('MMMM [de] YYYY'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: moment().startOf('month').format('D [de] MMMM') })).toBeInTheDocument();
  });

  it('com data inicial, abre no mês dela', () => {
    render(<CalendarioPeriodo inicio="2026-02-10" fim="" onChange={vi.fn()} />);
    expect(screen.getByText(moment('2026-02-01').format('MMMM [de] YYYY'))).toBeInTheDocument();
  });

  it('primeiro toque marca o início, o segundo o fim', async () => {
    const onChange = vi.fn();
    render(<CalendarioPeriodo inicio="2026-02-10" fim="" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: moment('2026-02-15').format('D [de] MMMM') }));
    expect(onChange).toHaveBeenLastCalledWith('2026-02-10', '2026-02-15');
  });
});
