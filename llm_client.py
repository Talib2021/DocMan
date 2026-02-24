# from openai import OpenAI

# client = OpenAI(api_key="your openai_key")   # USE ENV VARIABLE FOR KEY



# def ask_openai(prompt: str):
#     response = client.chat.completions.create(
#         model="gpt-4o-mini",
#         messages=[
#             {"role": "system", "content": "You are a helpful assistant."},
#             {"role": "user", "content": prompt}
#         ],
#         stream=True  #  This enables streaming
#     )

#     for chunk in response:
#         if chunk.choices[0].delta.content:
#             yield chunk.choices[0].delta.content



from openai import OpenAI

# Connect to local Ollama server
client = OpenAI(
    base_url="http://localhost:11434/v1",
    api_key="ollama"  # dummy value (not actually used)
)

def ask_openai(prompt: str):
    response = client.chat.completions.create(
        model="llama3.2",
        messages=[
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt}
        ],
        stream=True  # Enable streaming
    )

    for chunk in response:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content

