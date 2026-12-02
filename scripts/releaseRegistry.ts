import { createHash } from 'node:crypto'
import { z } from 'zod'

const registrySchema = z.object({ dist: z.object({ integrity: z.string() }) })

export async function publishedIntegrity(name: string, version: string): Promise<string | undefined> {
  const encodedName = encodeURIComponent(name)
  const url = `https://registry.npmjs.org/${encodedName}/${version}`
  const response = await fetch(url)
  if (response.status === 404) return undefined
  if (response.ok === false) throw new Error(`Registry lookup failed for ${name}: HTTP ${response.status}`)
  const contents: unknown = await response.json()
  const manifest = registrySchema.parse(contents)
  return manifest.dist.integrity
}

const packageSchema = z.object({ maintainers: z.array(z.object({ name: z.string() })) })

/** The npm users who can publish a package, or undefined for a name that isn't on npm yet. */
export async function packageOwners(name: string): Promise<string[] | undefined> {
  const encodedName = encodeURIComponent(name)
  const response = await fetch(`https://registry.npmjs.org/${encodedName}`)
  if (response.status === 404) return undefined
  if (response.ok === false) throw new Error(`Registry lookup failed for ${name}: HTTP ${response.status}`)
  const contents: unknown = await response.json()
  const manifest = packageSchema.parse(contents)
  return manifest.maintainers.map((maintainer) => maintainer.name)
}

export async function archiveIntegrity(path: string): Promise<string> {
  const bytes = await Bun.file(path).arrayBuffer()
  const buffer = Buffer.from(bytes)
  const hash = createHash('sha512')
  hash.update(buffer)
  const digest = hash.digest('base64')
  return `sha512-${digest}`
}
