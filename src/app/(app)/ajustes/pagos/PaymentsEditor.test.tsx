import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const saveMock = vi.fn();
const pauseMock = vi.fn();
const resumeMock = vi.fn();
const cancelMock = vi.fn();
const deleteMock = vi.fn();
vi.mock("./actions", () => ({
  savePayment: (id: string | null, input: unknown) => saveMock(id, input),
  pausePayment: (id: string) => pauseMock(id),
  resumePayment: (id: string) => resumeMock(id),
  cancelPayment: (id: string) => cancelMock(id),
  deletePayment: (id: string) => deleteMock(id),
}));

import type { Category } from "@/lib/data/catalog";
import { PaymentsEditor, type PaymentAccount, type PaymentItem } from "./PaymentsEditor";

const MSI_NOTICE =
  "Ojo: tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.";

const cat = (id: string, name: string, kind = "expense", archived = false): Category =>
  ({ id, name, kind, archived, color_index: 1 }) as unknown as Category;
const categories = [
  cat("c1", "Suscripciones"),
  cat("c2", "Comida"),
  cat("c3", "Sueldo", "income"),
  cat("c4", "Viejo", "expense", true),
];
const accounts: PaymentAccount[] = [
  { id: "a1", name: "Débito", type: "debit", archived: false, allowedCategoryIds: [] },
  { id: "a2", name: "Vales", type: "voucher", archived: false, allowedCategoryIds: ["c2"] },
];

function item(over: Partial<PaymentItem>): PaymentItem {
  return {
    id: "p1",
    name: "Netflix",
    kind: "expense",
    type: "subscription",
    mode: "manual",
    status: "active",
    days: [10],
    accountId: "a1",
    categoryId: "c1",
    paidCount: 0,
    subtitle: "Día 10 · manual",
    amountLabel: "$199",
    amountCents: 19900,
    installment: null,
    ...over,
  };
}

const sueldo = item({
  id: "p0",
  name: "Sueldo",
  kind: "income",
  type: "salary",
  days: [15, 31],
  categoryId: "c3",
  subtitle: "Días 15 y 31 · automático",
  amountLabel: "$10,000",
  amountCents: 1_000_000,
  paidCount: 2,
});
const netflix = item({});
const tele = item({
  id: "p2",
  name: "Tele Liverpool",
  type: "installment",
  subtitle: "Pago 4 de 12 · día 5",
  amountLabel: "$1,000",
  amountCents: 100_000,
  installment: { total: 12, paidBefore: 3, totalCents: 1_200_000 },
});

function renderEditor(items: PaymentItem[]) {
  return render(<PaymentsEditor items={items} accounts={accounts} categories={categories} />);
}

beforeEach(() => {
  for (const m of [saveMock, pauseMock, resumeMock, cancelMock, deleteMock]) {
    m.mockReset().mockResolvedValue({ ok: true });
  }
});

describe("PaymentsEditor lista", () => {
  it("agrupa en Ingresos, Suscripciones y Meses sin intereses", () => {
    renderEditor([sueldo, netflix, tele]);
    expect(screen.getByRole("heading", { name: "Ingresos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Suscripciones" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Meses sin intereses" })).toBeInTheDocument();
  });

  it("el MSI muestra Pago 4 de 12 y el aviso exacto", () => {
    renderEditor([tele]);
    expect(screen.getByText(/Pago 4 de 12/)).toBeInTheDocument();
    const notice = screen.getByText(
      (_, el) => el?.tagName === "P" && el.textContent === MSI_NOTICE,
    );
    expect(within(notice).getByText("Ojo:").tagName).toBe("STRONG");
  });

  it("un pago pausado muestra En pausa y ofrece Reanudar", () => {
    renderEditor([item({ status: "paused" })]);
    expect(screen.getByText("En pausa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reanudar Netflix" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pausar Netflix" })).toBeNull();
  });

  it("Pausar y Reanudar llaman a la acción", async () => {
    const { rerender } = renderEditor([netflix]);
    fireEvent.click(screen.getByRole("button", { name: "Pausar Netflix" }));
    await waitFor(() => expect(pauseMock).toHaveBeenCalledWith("p1"));
    rerender(
      <PaymentsEditor
        items={[item({ status: "paused" })]}
        accounts={accounts}
        categories={categories}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reanudar Netflix" }));
    await waitFor(() => expect(resumeMock).toHaveBeenCalledWith("p1"));
  });

  it("Cancelar pide confirmación antes de llamar a la acción", async () => {
    renderEditor([netflix]);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar pago Netflix" }));
    expect(screen.getByText(/Cancelar este pago no borra lo ya anotado/)).toBeInTheDocument();
    expect(cancelMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    await waitFor(() => expect(cancelMock).toHaveBeenCalledWith("p1"));
  });

  it("Borrar solo aparece sin cobros anotados", async () => {
    renderEditor([sueldo, netflix]);
    expect(screen.queryByRole("button", { name: "Borrar Sueldo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar pago Sueldo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Borrar Netflix" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí, borrar" }));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("p1"));
  });

  it("un error de la acción se muestra en role=alert", async () => {
    pauseMock.mockResolvedValue({ ok: false, error: "No se pudo guardar. Intenta de nuevo." });
    renderEditor([netflix]);
    fireEvent.click(screen.getByRole("button", { name: "Pausar Netflix" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
  });

  it("los botones táctiles miden al menos 44 px (min-h-11)", () => {
    renderEditor([netflix]);
    // La barra de título de la ventana (32 px) es la excepción documentada en Window.
    const buttons = screen
      .getAllByRole("button")
      .filter((b) => !/^(Minimizar|Restaurar)/.test(b.getAttribute("aria-label") ?? ""));
    expect(buttons.length).toBeGreaterThan(3);
    for (const b of buttons) expect(b.className).toMatch(/min-h-11/);
  });
});

describe("PaymentsEditor formulario", () => {
  function openNew() {
    renderEditor([]);
    fireEvent.click(screen.getByRole("button", { name: "+ PAGO" }));
  }

  it("ofrece Sueldo, Suscripción, MSI y Otro", () => {
    openNew();
    for (const name of ["Sueldo", "Suscripción", "MSI", "Otro"]) {
      expect(screen.getByRole("radio", { name })).toBeInTheDocument();
    }
  });

  it("MSI muestra total, meses, pagos ya hechos, un solo día y el aviso", () => {
    openNew();
    fireEvent.click(screen.getByRole("radio", { name: "MSI" }));
    expect(screen.getByLabelText("Total de la compra")).toBeInTheDocument();
    expect(screen.getByLabelText("Meses")).toBeInTheDocument();
    expect(screen.getByLabelText("Pagos ya hechos")).toBeInTheDocument();
    expect(screen.getByLabelText("Día del mes")).toBeInTheDocument();
    expect(screen.queryByLabelText("Segundo día")).toBeNull();
    expect(screen.queryByLabelText("Monto")).toBeNull();
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && el.textContent === MSI_NOTICE),
    ).toBeInTheDocument();
  });

  it("Sueldo ofrece quincena (15 y último), una vez al mes y otros días", async () => {
    openNew();
    fireEvent.click(screen.getByRole("radio", { name: "Sueldo" }));
    expect(screen.getByRole("radio", { name: "Cada quincena (15 y último)" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Una vez al mes" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Otros días" }));
    expect(screen.getByLabelText("Segundo día")).toBeInTheDocument();
  });

  it("enviar un sueldo válido manda kind income y días [15, 31]", async () => {
    openNew();
    fireEvent.click(screen.getByRole("radio", { name: "Sueldo" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nómina" } });
    fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "10,000" } });
    fireEvent.change(screen.getByLabelText("Cuenta"), { target: { value: "a1" } });
    fireEvent.change(screen.getByLabelText("Rubro"), { target: { value: "c3" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar pago" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        type: "salary",
        kind: "income",
        name: "Nómina",
        amount: "10,000",
        days: [15, 31],
        accountId: "a1",
        categoryId: "c3",
      }),
    );
  });

  it("enviar un MSI manda el bloque installments", async () => {
    openNew();
    fireEvent.click(screen.getByRole("radio", { name: "MSI" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Tele" } });
    fireEvent.change(screen.getByLabelText("Total de la compra"), { target: { value: "12000" } });
    fireEvent.change(screen.getByLabelText("Meses"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Pagos ya hechos"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Día del mes"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Cuenta"), { target: { value: "a1" } });
    fireEvent.change(screen.getByLabelText("Rubro"), { target: { value: "c1" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar pago" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        type: "installment",
        kind: "expense",
        days: [5],
        installments: { months: 12, alreadyPaid: 3, total: "12000" },
      }),
    );
  });

  it("el error del servidor se muestra en role=alert y el formulario sigue abierto", async () => {
    saveMock.mockResolvedValue({ ok: false, error: "El monto debe ser mayor a 0" });
    openNew();
    fireEvent.click(screen.getByRole("button", { name: "Guardar pago" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("El monto debe ser mayor a 0");
    expect(screen.getByLabelText("Nombre")).toBeInTheDocument();
  });

  it("el rubro de una cuenta de Vales se limita a los rubros permitidos", () => {
    openNew();
    fireEvent.change(screen.getByLabelText("Cuenta"), { target: { value: "a2" } });
    const options = within(screen.getByLabelText("Rubro")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Elige un rubro", "Comida"]);
  });

  it("los rubros de gasto no incluyen ingresos ni archivados", () => {
    openNew();
    const options = within(screen.getByLabelText("Rubro")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Elige un rubro",
      "Suscripciones",
      "Comida",
    ]);
  });
});

describe("PaymentsEditor edición", () => {
  it("no deja cambiar el tipo ni los campos MSI y avisa que aplica desde mañana", () => {
    renderEditor([tele]);
    fireEvent.click(screen.getByRole("button", { name: "Editar Tele Liverpool" }));
    expect(screen.getByText("Los cambios aplican desde mañana")).toBeInTheDocument();
    for (const radio of screen.getAllByRole("radio", { name: /^(Sueldo|Suscripción|MSI|Otro)$/ })) {
      expect(radio).toBeDisabled();
    }
    expect(screen.getByLabelText("Total de la compra")).toBeDisabled();
    expect(screen.getByLabelText("Meses")).toBeDisabled();
    expect(screen.getByLabelText("Pagos ya hechos")).toBeDisabled();
  });

  it("guardar manda el id y conserva el bloque MSI", async () => {
    renderEditor([tele]);
    fireEvent.click(screen.getByRole("button", { name: "Editar Tele Liverpool" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock).toHaveBeenCalledWith(
      "p2",
      expect.objectContaining({
        type: "installment",
        installments: { months: 12, alreadyPaid: 3, total: "12000" },
      }),
    );
  });
});

describe("PaymentsEditor modo privado", () => {
  const hidden = item({ amountLabel: "$■■■■", amountCents: null });

  it("la fila lleva $■■■■ y el monto real no está en el HTML", () => {
    const { container } = renderEditor([hidden]);
    expect(screen.getByText("$■■■■")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("199");
  });

  it("el campo monto de la edición llega vacío con placeholder", () => {
    renderEditor([hidden]);
    fireEvent.click(screen.getByRole("button", { name: "Editar Netflix" }));
    const amount = screen.getByLabelText("Monto");
    expect(amount).toHaveValue("");
    expect(amount).toHaveAttribute("placeholder", "Oculto en modo privado");
  });

  it("un MSI oculto no rompe la edición: no precarga el total", () => {
    const { container } = renderEditor([
      item({
        ...tele,
        amountLabel: "$■■■■",
        amountCents: null,
        installment: { total: 12, paidBefore: 3, totalCents: null },
      }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Editar Tele Liverpool" }));
    expect(screen.getByLabelText("Total de la compra")).toHaveValue("");
    expect(container.innerHTML).not.toContain("12000");
  });
});
