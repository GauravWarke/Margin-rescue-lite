## Optional Nebius help

Set NEBIUS_API_KEY as a production server secret, then redeploy with the DB binding. This also enables the existing synthetic invoice demo. Confirm model availability and pricing in Token Factory first. A configured key does not guarantee model access.

In Ask Rescue, choose Compare invoices. Select Send topic to Nebius to request a DeepSeek explanation. Only a fixed help prompt leaves the server. Shift summaries and invoice content stay local. The worker uses the OpenAI-compatible chat completions endpoint with deepseek-ai/DeepSeek-R1-0528, a 1024 token output limit and a 30 second timeout. Chat and synthetic extraction share four attempts per UTC day with five seconds between attempts. Failed calls may consume quota. Review actual model ID, response time and reported usage beside the answer and confirm token consumption in Token Factory.

For a separate paid Python smoke test on a trusted machine, install the openai package in a virtual environment and run python nebius_check.py from src with the same environment variable. This bypasses the web quota. It sends hello only. Never place keys in source, browser code, screenshots or logs.
