import os
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma

def load_vector_store(vector_path: str):
    """
    Load an existing Chroma vector store from disk
    """

    if not os.path.exists(vector_path):
        raise FileNotFoundError(f"Vector path not found: {vector_path}")

    embeddings = HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2"
    )

    vectordb = Chroma(
        persist_directory=vector_path,
        embedding_function=embeddings
    )

    return vectordb
