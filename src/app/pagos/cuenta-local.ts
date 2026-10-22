import { CobroCuenta, CuentaDetalle, EstadoPago, TipoPago } from '../models/pago.model';

/**
 * Actualiza el estado de cuenta en pantalla con la respuesta del servidor (cobrar, anular, agregar
 * un cobro), sin volver a pedirlo. Recalcula los totales con las mismas reglas que el backend
 * (academic.application.pagos.cuentas): los anulados no cuentan y un pendiente vence al pasar su fecha.
 */

/** Cobro tal como lo devuelve el backend (POST /payments/, /{id}/pagar/, /{id}/anular/). */
export interface PagoRespuesta {
  id_pago: number;
  tipo: TipoPago;
  estado: EstadoPago;
  monto: number | string | null; // el Decimal llega como texto
  fecha_pago: string | null;
  fecha_vencimiento?: string | null;
  descripcion?: string | null;
  id_voucher: number | null;
}

/** Cuándo vence (los cobros antiguos solo traen fecha_pago). */
export function vencimiento(c: { fecha_vencimiento?: string | null; fecha_pago: string | null }): string | null {
  return c.fecha_vencimiento ?? c.fecha_pago;
}

export function hoyISO(): string {
  return new Date().toLocaleDateString('sv-SE');
}

/** Suma en céntimos para no arrastrar errores de punto flotante. */
function suma(cobros: CobroCuenta[]): number {
  return cobros.reduce((acc, c) => acc + Math.round(Number(c.monto ?? 0) * 100), 0) / 100;
}

function aCobro(pago: PagoRespuesta, hoy: string): CobroCuenta {
  const vence = vencimiento(pago);
  return {
    id_pago: pago.id_pago,
    tipo: pago.tipo,
    descripcion: pago.descripcion ?? null,
    estado: pago.estado,
    monto: pago.monto == null ? null : Number(pago.monto),
    fecha_vencimiento: vence,
    fecha_pago: pago.fecha_pago,
    id_voucher: pago.id_voucher,
    vencido: pago.estado === 'PENDIENTE' && !!vence && vence < hoy,
  };
}

/** Totales, vencidos, próximo cobro y situación a partir de los cobros. */
export function recalcularCuenta(cuenta: CuentaDetalle, hoy = hoyISO()): CuentaDetalle {
  const vence = (c: CobroCuenta) => vencimiento(c) ?? '9999';
  const cobros = cuenta.cobros
    .map(c => ({ ...c, vencido: c.estado === 'PENDIENTE' && vence(c) < hoy }))
    .sort((a, b) => vence(a).localeCompare(vence(b)) || a.id_pago - b.id_pago);
  const vigentes = cobros.filter(c => c.estado !== 'ANULADO');
  const pendientes = vigentes.filter(c => c.estado === 'PENDIENTE');
  const vencidos = pendientes.filter(c => c.vencido);
  const proximo = pendientes.filter(c => !c.vencido).sort((a, b) => vence(a).localeCompare(vence(b)))[0];

  return {
    ...cuenta,
    cobros,
    total: suma(vigentes),
    pagado: suma(vigentes.filter(c => c.estado === 'PAGADO')),
    pendiente: suma(pendientes),
    vencido: suma(vencidos),
    cobros_vencidos: vencidos.length,
    proximo: proximo
      ? { tipo: proximo.tipo, monto: Number(proximo.monto ?? 0), fecha_pago: vencimiento(proximo), descripcion: proximo.descripcion }
      : null,
    situacion: vencidos.length ? 'CON_DEUDA' : (vigentes.length ? 'AL_DIA' : 'SIN_COBROS'),
  };
}

/** Reemplaza (o agrega, si es nuevo) el cobro que devolvió el servidor y recalcula la cuenta. */
export function aplicarPagoEnCuenta(cuenta: CuentaDetalle, pago: PagoRespuesta, hoy = hoyISO()): CuentaDetalle {
  const cobro = aCobro(pago, hoy);
  const existe = cuenta.cobros.some(c => c.id_pago === cobro.id_pago);
  const cobros = existe ? cuenta.cobros.map(c => (c.id_pago === cobro.id_pago ? cobro : c)) : [...cuenta.cobros, cobro];
  return recalcularCuenta({ ...cuenta, cobros }, hoy);
}

const MESES_MIN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/**
 * Cómo se llama un cobro en pantalla: su concepto guardado o, en los cobros antiguos sin concepto,
 * uno armado con el tipo y el mes de VENCIMIENTO (no el del pago).
 */
export function nombreDeCobro(c: { tipo: TipoPago; descripcion?: string | null; fecha_vencimiento?: string | null; fecha_pago?: string | null }): string {
  if (c.descripcion) return c.descripcion;
  if (c.tipo === 'MATRICULA') return 'Matrícula';
  if (c.tipo === 'OTRO') return 'Otro cobro';
  const vence = c.fecha_vencimiento ?? c.fecha_pago;
  if (!vence) return 'Pensión';
  const [anio, mes] = vence.split('-').map(Number);
  return `Pensión de ${MESES_MIN[mes - 1]} ${anio}`;
}
