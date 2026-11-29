import type { ElementGroupDef } from '../types/publisher';

/**
 * Group folders: the names and colours a person can actually recognise.
 *
 * A `groupId` is a random string. Once a person drags one layer onto another, the list shows a
 * folder — and a folder called `grp-1772…` in an untinted default is not a folder, it is a UUID with
 * a nice icon. So every group gets a name and a colour at the moment it is created, and both are
 * editable on the row.
 *
 * Eight colours, cycled by group count. Chosen to stay distinguishable at 12 px (the folder glyph)
 * and to survive being drawn as a 2 px rule down the side of the member rows.
 */
export const GROUP_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'violet', label: 'Violet', hex: '#6e56cf' },
  { id: 'blue', label: 'Blue', hex: '#2f80ed' },
  { id: 'teal', label: 'Teal', hex: '#0e9384' },
  { id: 'green', label: 'Green', hex: '#12b76a' },
  { id: 'amber', label: 'Amber', hex: '#f79009' },
  { id: 'rose', label: 'Rose', hex: '#f04438' },
  { id: 'pink', label: 'Pink', hex: '#ee46bc' },
  { id: 'slate', label: 'Slate', hex: '#667085' },
];

export const DEFAULT_GROUP_COLOR = GROUP_COLORS[0].hex;

/** The colour a new group gets — the next one in the palette, so two folders never look alike. */
export function nextGroupColor(existing: ElementGroupDef[]): string {
  return GROUP_COLORS[existing.length % GROUP_COLORS.length].hex;
}

/**
 * "Group 1", "Group 2"… counted against the document, not the page: two pages both showing
 * "Group 1" is fine (they are separate documents-worth of rows), but reusing a number inside one
 * list is not, so the count is of groups that already exist.
 */
export function nextGroupName(existing: ElementGroupDef[]): string {
  const used = new Set(existing.map((group) => group.name.trim()));
  let index = existing.length + 1;
  while (used.has(`Group ${index}`)) index += 1;
  return `Group ${index}`;
}

/** Metadata for one group, with the fallbacks a pre-folders document needs. */
export function groupMetaFor(
  groups: ElementGroupDef[] | undefined,
  groupId: string,
): { name: string; color: string } {
  const found = groups?.find((group) => group.id === groupId);
  return { name: found?.name || 'Group', color: found?.color || DEFAULT_GROUP_COLOR };
}
