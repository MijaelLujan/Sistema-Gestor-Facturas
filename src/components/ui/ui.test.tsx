// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Button, Field, Notice } from './ui';
afterEach(cleanup);
describe('Controles accesibles', () => {
  it('asocia el error con el campo y su etiqueta', () => {
    render(<Field label="Celular" error="Completa 8 dígitos." />);
    const input = screen.getByLabelText('Celular');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toContain(
      'Completa 8 dígitos.',
    );
  });
  it('bloquea doble interacción durante un envío', () => {
    const action = vi.fn();
    render(
      <Button busy onClick={action}>
        Enviando reporte…
      </Button>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(action).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-busy')).toBe('true');
  });
  it('anuncia un error y permite enfocarlo', () => {
    render(
      <Notice tone="error" focus>
        Revisa la conexión.
      </Notice>,
    );
    expect(screen.getByRole('alert')).toBe(document.activeElement);
  });
});
