"""Run manually on a trusted server. One billed request, no invoice data."""
import os
import time


def main():
    if not os.getenv("NEBIUS_API_KEY"):
        raise SystemExit("Set NEBIUS_API_KEY in the server environment first.")
    from openai import OpenAI
    client = OpenAI(base_url="https://api.tokenfactory.nebius.com/v1/",
                    api_key=os.environ["NEBIUS_API_KEY"], timeout=30, max_retries=0)
    start = time.monotonic()
    response = client.chat.completions.create(
        model="deepseek-ai/DeepSeek-R1-0528", max_tokens=1024,
        messages=[{"role": "system", "content": "You are a helpful assistant"},
                  {"role": "user", "content": [{"type": "text", "text": "hello"}]}])
    print(response.model, round((time.monotonic() - start) * 1000), "ms")
    print(response.usage)
    print(response.choices[0].message.content)


if __name__ == "__main__":
    main()
