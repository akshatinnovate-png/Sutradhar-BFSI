import os
import tempfile

# Isolate every test run in its own state directory before sutradhar.config is imported.
os.environ.setdefault("SUTRADHAR_VAR", tempfile.mkdtemp(prefix="sutradhar-test-"))
