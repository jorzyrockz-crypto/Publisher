import React from 'react';
import { Columns3, Minus, Plus, Rows3, Table as TableIcon } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { TABLE_THEMES } from '../../constants/tableThemes';
import type { TableElement } from '../../types/publisher';

/**
 * A table, in the drawer.
 *
 * Step 2 of `docs/inspector-map.md`: a table used to have no left-hand home at all — the drawer gave it X/Y/W/H
 * and the contextual bar nothing, so changing a theme meant crossing the screen. Everything a table has now
 * lives here: the six themes, header and banding, rows and columns, and its three colours.
 *
 * The colours deliberately do **not** use the ColorInput popover. The app's rule (`docs/smart-colour.md`, enforced by
 * `check:colour-panel`) is that a colour in a drawer opens the Smart Colour panel rather than spawning a
 * popover — so each swatch below is a button that opens the panel on that role, exactly as the Edit drawer does
 * for a text box's fill.
 *
 * Adding and removing is one tap per row or column, and removing refuses to go below 1×1: a table with no cells
 * is not a smaller table, it is a broken element.
 */

const CARD = 'space-y-2 p-2.5 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb]';
const LABEL = 'block text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#6a7682] mb-1';
const CHIP =
  'h-7 rounded-[7px] border border-[#e5e9ee] bg-white text-[11px] font-semibold text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1';

const Card: React.FC<{ title: string; children: React.ReactNode; hint?: string }> = ({
  title,
  children,
  hint,
}) => (
  <div className="space-y-1.5">
    <p className={LABEL}>{title}</p>
    <div className={CARD}>{children}</div>
    {hint && <p className="text-[10px] leading-snug text-[#9aa4af]">{hint}</p>}
  </div>
);

export const TablePanel: React.FC<{ table: TableElement }> = ({ table }) => {
  const { updateElement, openColourControl } = usePublisher();

  const patch = (values: Partial<TableElement>) => updateElement(table.id, values);

  /**
   * A theme sets all six colours and both switches at once — that is what makes it a theme.
   *
   * `themeLinks: {}` is the other half. A `TABLE_THEMES` preset is a finished design, so applying one makes the
   * table bespoke: the header and the alternating rows stop following the document's colour scheme, and a scheme
   * switch will not overwrite the preset the teacher just chose. Passing no role would have done the same for the
   * three colours below, but an empty map also clears a link that was there before, which a partial write cannot.
   */
  const applyTheme = (themeId: string) => {
    const theme = TABLE_THEMES.find((entry) => entry.id === themeId);
    if (!theme) return;
    patch({
      themeLinks: {},
      themeId: theme.id,
      headerBg: theme.headerBg,
      headerColor: theme.headerColor,
      cellBg: theme.cellBg,
      altRowBg: theme.altRowBg,
      cellColor: theme.cellColor,
      borderColor: theme.borderColor,
      borderWidth: theme.borderWidth,
      bandedRows: true,
      showHeaderRow: true,
    });
  };

  const addRow = () => {
    // "Add row" appends a row of empty cells: a placeholder like "Data 3,1" is text nobody asked for and has
    // to be deleted before the table can be filled in.
    const next = Array.from({ length: table.cols }, () => '');
    patch({ rows: table.rows + 1, data: [...table.data, next], height: table.height + 36 });
  };

  const removeRow = () => {
    if (table.rows <= 1) return;
    patch({
      rows: table.rows - 1,
      data: table.data.slice(0, -1),
      height: Math.max(36, table.height - 36),
    });
  };

  const addColumn = () => {
    patch({ cols: table.cols + 1, data: table.data.map((row) => [...row, '']) });
  };

  const removeColumn = () => {
    if (table.cols <= 1) return;
    patch({ cols: table.cols - 1, data: table.data.map((row) => row.slice(0, -1)) });
  };

  const swatch = (role: 'headerBg' | 'altRowBg' | 'borderColor', label: string) => {
    const value = String(table[role] ?? (role === 'altRowBg' ? '#f1f5f9' : '#ffffff'));
    return (
      <button
        type="button"
        key={role}
        onClick={() => openColourControl({ kind: 'table', elementId: table.id, role, label: `${label} colour` })}
        className="flex min-w-0 items-center gap-1.5 rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 py-1 text-[10.5px] font-semibold text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
        title={`${label} — smart colours`}
      >
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 flex-shrink-0 rounded-full border border-black/15"
          style={{ backgroundColor: value }}
        />
        <span className="truncate">{label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <Card title="Theme" hint="A theme sets the colours, the header and the banding together.">
        <div className="grid grid-cols-2 gap-1.5">
          {TABLE_THEMES.map((theme) => {
            const active = table.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => applyTheme(theme.id)}
                aria-pressed={active}
                className={`rounded-[8px] border p-1 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#d3c9f9] bg-[#efeafd] ring-1 ring-[#6e56cf]/30'
                    : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9]'
                }`}
                title={theme.name}
              >
                <span className="mb-1 flex h-4 w-full flex-col overflow-hidden rounded-[4px] border border-black/5">
                  <span className="h-1.5 w-full" style={{ backgroundColor: theme.headerBg }} />
                  <span className="h-1 w-full" style={{ backgroundColor: theme.cellBg }} />
                  <span className="h-1 w-full" style={{ backgroundColor: theme.altRowBg }} />
                </span>
                <span className="block truncate text-[10px] font-semibold text-[#4a5661]">{theme.name}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Rows & columns">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#161a22]">
            <Rows3 size={12} className="text-[#6e56cf]" />
            {table.rows} × {table.cols}
          </span>
          <span className="text-[10px] tabular-nums text-[#9aa4af]">
            {table.rows} row{table.rows === 1 ? '' : 's'} · {table.cols} col{table.cols === 1 ? '' : 's'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" onClick={addRow} className={CHIP} title="Add a row" aria-label="Add a row">
            <Plus size={11} /> Row
          </button>
          <button
            type="button"
            onClick={removeRow}
            disabled={table.rows <= 1}
            className={CHIP}
            aria-label="Remove the last row"
            title={table.rows <= 1 ? 'A table needs at least one row' : 'Remove the last row'}
          >
            <Minus size={11} /> Row
          </button>
          <button type="button" onClick={addColumn} className={CHIP} title="Add a column" aria-label="Add a column">
            <Plus size={11} /> Column
          </button>
          <button
            type="button"
            onClick={removeColumn}
            disabled={table.cols <= 1}
            className={CHIP}
            aria-label="Remove the last column"
            title={table.cols <= 1 ? 'A table needs at least one column' : 'Remove the last column'}
          >
            <Minus size={11} /> Column
          </button>
        </div>
      </Card>

      <Card title="Header & banding">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#161a22]">Header row</span>
          <input
            type="checkbox"
            checked={table.showHeaderRow !== false}
            onChange={() => patch({ showHeaderRow: table.showHeaderRow === false })}
            className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
            aria-label="Header row"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#161a22]">Banded rows</span>
          <input
            type="checkbox"
            checked={table.bandedRows !== false}
            onChange={() => patch({ bandedRows: table.bandedRows === false })}
            className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
            aria-label="Banded rows"
          />
        </label>
      </Card>

      <Card title="Colours" hint="Each swatch opens the smart colours.">
        <div className="grid grid-cols-2 gap-1.5">
          {swatch('headerBg', 'Header')}
          {swatch('altRowBg', 'Alt row')}
          {swatch('borderColor', 'Border')}
        </div>
        <label className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] font-semibold text-[#161a22]">Border width</span>
          <span className="flex items-center gap-1 text-[10px] text-[#9aa4af]">
            <input
              type="number"
              min={0}
              max={6}
              value={table.borderWidth}
              onChange={(event) =>
                patch({ borderWidth: Math.max(0, Math.min(6, Number(event.target.value) || 0)) })
              }
              aria-label="Border width"
              className="h-6 w-12 rounded-[6px] border border-[#e5e9ee] bg-white px-1 text-center text-[11px] font-semibold tabular-nums text-[#161a22] outline-none"
            />
            px
          </span>
        </label>
      </Card>

      <p className="flex items-center gap-1 text-[10px] leading-snug text-[#9aa4af]">
        <TableIcon size={10} /> Cell text is edited on the canvas, in the cell itself.
        <Columns3 size={10} className="ml-1" /> Print checks stay in the Inspector.
      </p>
    </div>
  );
};
