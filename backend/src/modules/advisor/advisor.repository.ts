import { dbPool } from '../../config/database.js'

export interface CatalogAgent {
  id: string
  slug: string
  name: string
  shortDescription: string
  category: string | null
  tags: string[]
  priceAda: number | null
  tools: string[]
  starters: string[]
}

/** The agents anyone may run: the same rule the marketplace uses. */
export async function listCatalogAgents(limit = 60): Promise<CatalogAgent[]> {
  const { rows } = await dbPool.query<{
    id: string
    slug: string
    name: string
    short_description: string
    category: string | null
    tags: string[] | null
    price: string | null
    tools: string[] | null
    starters: unknown
  }>(
    `SELECT a.id, a.slug, a.name, a.short_description, c.name AS category, a.tags,
            a.pricing_config->>'priceAda' AS price,
            a.model_config_ref->'starterPrompts' AS starters,
            (SELECT array_agg(t.tool_name ORDER BY t.tool_name)
               FROM agent_tools t WHERE t.agent_id = a.id AND t.is_enabled) AS tools
       FROM agents a
       JOIN users u ON u.id = a.owner_id
       LEFT JOIN agent_categories c ON c.id = a.category_id
      WHERE a.status = 'published' AND a.visibility = 'public' AND a.is_test = FALSE
        AND u.account_status = 'active' AND a.current_published_version_id IS NOT NULL
      ORDER BY a.execution_count DESC NULLS LAST, a.created_at
      LIMIT $1`,
    [limit]
  )
  return rows.map((r) => {
    const price = Number(r.price ?? 0)
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      shortDescription: r.short_description,
      category: r.category,
      tags: r.tags ?? [],
      priceAda: Number.isFinite(price) && price > 0 ? price : null,
      tools: r.tools ?? [],
      starters: Array.isArray(r.starters) ? r.starters.filter((s): s is string => typeof s === 'string') : [],
    }
  })
}
