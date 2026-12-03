import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Account, Category } from "@/lib/data/catalog";
import { TransactionForm } from "./TransactionForm";

const base = { user_id: "u", created_at: "2026-01-01T00:00:00Z" };
const cat = (id: string, name: string, kind: string, archived = false): Category =>
  ({ ...base, id, name, kind, color_index: 0, icon: null, archived }) as unknown as Category;
const acct = (id: string, name: string, type: string): Account =>
  ({
    ...base,
    id,
    name,
    type,
    initial_balance_cents: 0,
    archived: false,
    allowedCategoryIds: [],
  }) as unknown as Account;

const categories = [
  cat("c1", "Comida", "expense"),
  cat("c2", "Transporte", "expense"),
  cat("c3", "Viejo", "expense", true),
  cat("c4", "Sueldo", "income"),
];
const vales = {
  ...acct("a3", "Vales", "voucher"),
  allowedCategoryIds: ["c1", "c5"],
} as Account;
const accounts = [acct("a1", "Efectivo", "cash"), acct("a2", "Débito", "debit")];
const action = vi.fn(async () => null);

const initial = {
  id: "t1",
  kind: "expense" as const,
  amount: "50",
  occurredAt: "2026-12-01T10:00",
  accountId: "a1",
  categoryId: "c1",
  note: "",
};

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  return render(
    <TransactionForm
      categories={categories}
      accounts={accounts}
      defaultAccountId="a2"
      action={action}
      {...props}
    />,
  );
}

const grid = () => screen.getByRole("region", { name: "rubro.sel" });
const gridNames = () =>
  within(grid())
    .getAllByRole("button")
    .map((b) => b.textContent);

describe("TransactionForm", () => {
  it("con Gasto lista solo rubros de gasto no archivados", () => {
    renderForm();
    expect(gridNames()).toEqual(["Comida", "Transporte"]);
  });

  it("con Ingreso lista solo rubros de ingreso", () => {
    renderForm();
    fireEvent.click(screen.getByRole("radio", { name: "INGRESO" }));
    expect(gridNames()).toEqual(["Sueldo"]);
  });

  it("al editar incluye el rubro actual aunque esté archivado", () => {
    renderForm({ initial: { ...initial, categoryId: "c3" } });
    expect(gridNames()).toEqual(["Comida", "Transporte", "Viejo"]);
  });

  it("el botón guarda en rubro y cuenta, y cambia al elegir otros", () => {
    renderForm();
    const save = () => screen.getByRole("button", { name: /^GUARDAR EN/ });
    expect(save()).toHaveTextContent("GUARDAR EN COMIDA · DÉBITO");
    fireEvent.click(within(grid()).getByRole("button", { name: "Transporte" }));
    expect(save()).toHaveTextContent("GUARDAR EN TRANSPORTE · DÉBITO");
    fireEvent.click(screen.getByRole("button", { name: "Efectivo" }));
    expect(save()).toHaveTextContent("GUARDAR EN TRANSPORTE · EFECTIVO");
  });

  it("el monto se muestra con PixelNumber, con signo, y nunca oculto", () => {
    const { container } = renderForm();
    for (const k of ["1", "4", "5"]) fireEvent.click(screen.getByRole("button", { name: k }));
    const px = container.querySelector("[data-tone]");
    expect(px).toHaveTextContent("$145");
    expect(px).toHaveClass("font-pixel");
    expect(screen.queryByLabelText("Monto oculto")).not.toBeInTheDocument();
    expect(screen.getByTestId("amount-display")).toHaveTextContent("−$145");
    fireEvent.click(screen.getByRole("radio", { name: "INGRESO" }));
    expect(screen.getByTestId("amount-display")).toHaveTextContent("+$145");
  });

  it("el monto viaja como texto en un input hidden", () => {
    const { container } = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    expect(container.querySelector('input[type="hidden"][name="amount"]')).toHaveValue("7");
  });

  it("avisa cuando el periodo está cerrado y borra en dos pasos", () => {
    const del = vi.fn(async () => null);
    renderForm({ closedPeriodWarning: true, onDelete: del, initial });
    expect(
      screen.getByText("Este periodo está cerrado. Los cambios modifican su resultado."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Borrar" }));
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar borrado" }));
    expect(del).toHaveBeenCalledOnce();
  });
});

describe("TransactionForm con cuenta Vales", () => {
  it("con GASTO la rejilla muestra solo los rubros permitidos", () => {
    renderForm({ accounts: [...accounts, vales] });
    fireEvent.click(screen.getByRole("button", { name: "Vales" }));
    expect(gridNames()).toEqual(["Comida"]);
  });

  it("al cambiar a Vales con otro rubro elegido, se limpia la selección", () => {
    renderForm({ accounts: [...accounts, vales] });
    fireEvent.click(within(grid()).getByRole("button", { name: "Transporte" }));
    fireEvent.click(screen.getByRole("button", { name: "Vales" }));
    expect(within(grid()).queryByRole("button", { name: "Transporte" })).toBeNull();
    expect(screen.getByRole("button", { name: /^GUARDAR EN COMIDA · VALES/ })).toBeInTheDocument();
  });

  it("con INGRESO, cambiar a Vales conserva el rubro de ingreso elegido", () => {
    renderForm({
      accounts: [...accounts, vales],
      categories: [...categories, cat("c6", "Venta", "income")],
    });
    fireEvent.click(screen.getByRole("radio", { name: "INGRESO" }));
    fireEvent.click(within(grid()).getByRole("button", { name: "Venta" }));
    fireEvent.click(screen.getByRole("button", { name: "Vales" }));
    expect(screen.getByRole("button", { name: /^GUARDAR EN VENTA/ })).toBeInTheDocument();
  });

  it("al editar un gasto Vales con rubro ya no permitido, ese rubro sigue visible y elegido", () => {
    renderForm({
      accounts: [...accounts, vales],
      initial: { ...initial, accountId: "a3", categoryId: "c2" },
    });
    expect(gridNames()).toContain("Transporte");
    expect(screen.getByRole("button", { name: /^GUARDAR EN TRANSPORTE/ })).toBeInTheDocument();
  });

  it("con INGRESO muestra todos los rubros de ingreso", () => {
    renderForm({ accounts: [...accounts, vales] });
    fireEvent.click(screen.getByRole("button", { name: "Vales" }));
    fireEvent.click(screen.getByRole("radio", { name: "INGRESO" }));
    expect(gridNames()).toEqual(["Sueldo"]);
  });
});

describe("TransactionForm sin catálogo (primer uso)", () => {
  it("sin rubros del tipo elegido muestra «Crear rubros» en vez del formulario deshabilitado", () => {
    renderForm({ categories: [cat("c4", "Sueldo", "income")] });
    expect(screen.getByRole("link", { name: "Crear rubros" })).toHaveAttribute(
      "href",
      "/ajustes/rubros",
    );
    expect(screen.queryByRole("link", { name: "Crear cuentas" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^GUARDAR/ })).toBeNull();

    // Con Ingreso sí hay rubro: vuelve el formulario.
    fireEvent.click(screen.getByRole("radio", { name: "INGRESO" }));
    expect(screen.queryByRole("link", { name: "Crear rubros" })).toBeNull();
    expect(screen.getByRole("button", { name: /^GUARDAR EN SUELDO/ })).toBeEnabled();
  });

  it("sin cuentas activas muestra «Crear cuentas»", () => {
    renderForm({ accounts: [], defaultAccountId: null });
    expect(screen.getByRole("link", { name: "Crear cuentas" })).toHaveAttribute(
      "href",
      "/ajustes/cuentas",
    );
    expect(screen.queryByRole("link", { name: "Crear rubros" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^GUARDAR/ })).toBeNull();
  });

  it("sin rubros ni cuentas muestra ambos enlaces", () => {
    renderForm({ categories: [], accounts: [], defaultAccountId: null });
    expect(screen.getByRole("link", { name: "Crear rubros" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear cuentas" })).toBeInTheDocument();
  });
});
