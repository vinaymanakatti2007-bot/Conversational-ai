"""
ConversaAI - App Entrypoint
Direct compatibility alias for run.py
"""

from run import app

if __name__ == "__main__":
    import os
    port = int(os.getenv("PORT", 5000))
    debug_mode = os.getenv("FLASK_DEBUG", "False").lower() in ("true", "1")
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    print(f"🚀 ConversaAI Server running at http://{host}:{port}")
    app.run(host=host, port=port, debug=debug_mode)
