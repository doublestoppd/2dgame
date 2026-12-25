// Entity type registry shared by the validator, the runtime and the editor's
// property panel. Add new placeable things here (NPCs, chests, enemies ...).

export type PropKind = 'string' | 'text' | 'facing' | 'mapRef' | 'spawnRef';

export interface PropField {
  key: string;
  label: string;
  kind: PropKind;
  default: string;
  required?: boolean;
}

export interface EntityTypeDef {
  type: string;
  label: string;
  /** Whether the entity has an editable width/height in tiles. */
  sized: boolean;
  /** Editor overlay colour. */
  color: string;
  fields: readonly PropField[];
}

export const ENTITY_TYPES: readonly EntityTypeDef[] = [
  {
    type: 'spawn',
    label: 'Player spawn',
    sized: false,
    color: '#4fd1ff',
    fields: [{ key: 'facing', label: 'Facing', kind: 'facing', default: 'down' }],
  },
  {
    type: 'transition',
    label: 'Map transition',
    sized: true,
    color: '#ffb347',
    fields: [
      { key: 'targetMap', label: 'Target map', kind: 'mapRef', default: '', required: true },
      { key: 'targetSpawn', label: 'Target spawn', kind: 'spawnRef', default: '', required: true },
    ],
  },
  {
    type: 'sign',
    label: 'Sign (readable text)',
    sized: false,
    color: '#f5e663',
    fields: [{ key: 'text', label: 'Text', kind: 'text', default: 'Placeholder text.' }],
  },
];

export const ENTITY_TYPE_BY_ID: ReadonlyMap<string, EntityTypeDef> = new Map(ENTITY_TYPES.map((t) => [t.type, t]));
