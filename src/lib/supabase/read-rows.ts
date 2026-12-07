const PAGE_SIZE = 500;
const IDS_PER_REQUEST = 100;

type RowsQuery<Row> = {
  range(from: number, to: number): PromiseLike<{
    data: Row[] | null;
    error: { message: string } | null;
  }>;
};

/** Read every page of a query ordered by a unique key or with one as its final sort. */
export async function readAllRows<Row>(query: RowsQuery<Row>, description: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`${description}: ${error.message}`);
    if (!data) return rows;
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

/** Group IDs before building an IN filter to keep the request URL short. */
export async function readRowsByIds<Row>(
  ids: string[],
  query: (batch: string[]) => RowsQuery<Row>,
  description: string
): Promise<Row[]> {
  const uniqueIds = [...new Set(ids)];
  const rows: Row[] = [];
  for (let from = 0; from < uniqueIds.length; from += IDS_PER_REQUEST) {
    const batch = uniqueIds.slice(from, from + IDS_PER_REQUEST);
    for (const row of await readAllRows(query(batch), description)) rows.push(row);
  }
  return rows;
}
