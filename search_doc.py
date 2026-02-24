from load_vector import load_vector_store

def search_documents(db, question: str, doc_ids: list):
    """
    Search across multiple document vectors stored in Chroma
    """

    if not doc_ids:
        return ""

    cur = db.cursor(dictionary=True)

    placeholders = ",".join(["%s"] * len(doc_ids))

    query = f"""
        SELECT id, vector_path
        FROM common
        WHERE id IN ({placeholders})
    """

    #  MUST be tuple
    cur.execute(query, tuple(doc_ids))
    rows = cur.fetchall()

    all_context = []

    for row in rows:
        vector_path = row["vector_path"]

        if not vector_path:
            continue

        vectordb = load_vector_store(vector_path)
        results = vectordb.similarity_search(question, k=3)

        for r in results:
            all_context.append(r.page_content)

    return "\n\n".join(all_context)
