"""Single urllib surface for every network client.

Network clients share the same request and error types through this module.
"""

from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

__all__ = ["HTTPError", "Request", "URLError", "urlopen"]
