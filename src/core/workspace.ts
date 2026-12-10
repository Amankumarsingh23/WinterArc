import { WinterDB } from './database'

const workspaces = [new WinterDB(), new WinterDB(true)] as const

export const workspace = (demo: boolean) => workspaces[Number(demo)]
