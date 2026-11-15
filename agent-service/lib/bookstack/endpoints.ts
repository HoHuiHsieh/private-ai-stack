/* eslint-disable */
// GENERATED from the BookStack MCP reference (_mcp_openapi/bookstack/rest.py and models.py),
// plus read-only image and import endpoints checked against the BookStack API docs (/api/docs.json).
// Do not edit by hand. Regenerate when the API list changes.

export type BookstackEndpoint = {
  name: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** API path, starting with api/, with {field} placeholders filled from the arguments. */
  path: string;
  /** Argument names sent as query parameters (object values become filter[key]=value). */
  query: string[];
  /** Argument names sent in the JSON body (null and missing values are omitted). */
  body: string[];
  /** Export or binary endpoint: text is returned as content, binary as a size summary. */
  raw: boolean;
  description: string;
  inputSchema: Record<string, unknown>;
};

export const BOOKSTACK_ENDPOINTS: BookstackEndpoint[] = [
  {
    "name": "get_system_info",
    "method": "GET",
    "path": "api/system",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read details of the BookStack instance (version, base URL).",
    "inputSchema": {
      "type": "object",
      "properties": {},
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "list_books",
    "method": "GET",
    "path": "api/books",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List books visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_book",
    "method": "POST",
    "path": "api/books",
    "query": [],
    "body": [
      "name",
      "description"
    ],
    "raw": false,
    "description": "Create a book.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "name": {
          "description": "Book name",
          "maxLength": 255,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Book description",
          "title": "Description"
        }
      },
      "required": [
        "name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_book",
    "method": "GET",
    "path": "api/books/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a book with the structure of its chapters and pages.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Book ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_book",
    "method": "PUT",
    "path": "api/books/{id}",
    "query": [],
    "body": [
      "name",
      "description"
    ],
    "raw": false,
    "description": "Update a book's name or description.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Book ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 255,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New book name",
          "title": "Name"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New book description",
          "title": "Description"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_book",
    "method": "DELETE",
    "path": "api/books/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a book.\n\nDESTRUCTIVE: typically moves the item to the recycle bin.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Book ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "export_book",
    "method": "GET",
    "path": "api/books/{id}/export/{format}",
    "query": [],
    "body": [],
    "raw": true,
    "description": "Export a book.\n\nText formats return 'content' (cut at max_chars); pdf and zip return only their size.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Book ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "format": {
          "default": "markdown",
          "description": "Export format",
          "enum": [
            "html",
            "pdf",
            "plaintext",
            "markdown",
            "zip"
          ],
          "title": "Format",
          "type": "string"
        },
        "max_chars": {
          "default": 50000,
          "description": "Maximum characters of text returned",
          "maximum": 500000,
          "minimum": 1,
          "title": "Max Chars",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_chapters",
    "method": "GET",
    "path": "api/chapters",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List chapters visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_chapter",
    "method": "POST",
    "path": "api/chapters",
    "query": [],
    "body": [
      "book_id",
      "name",
      "description"
    ],
    "raw": false,
    "description": "Create a chapter in a book.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "book_id": {
          "description": "Parent book ID",
          "minimum": 1,
          "title": "Book Id",
          "type": "integer"
        },
        "name": {
          "description": "Chapter name",
          "maxLength": 255,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Chapter description",
          "title": "Description"
        }
      },
      "required": [
        "book_id",
        "name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_chapter",
    "method": "GET",
    "path": "api/chapters/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a chapter with its pages.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Chapter ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_chapter",
    "method": "PUT",
    "path": "api/chapters/{id}",
    "query": [],
    "body": [
      "name",
      "description",
      "book_id"
    ],
    "raw": false,
    "description": "Update a chapter. Providing book_id moves it to that book.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Chapter ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 255,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New chapter name",
          "title": "Name"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New chapter description",
          "title": "Description"
        },
        "book_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Move the chapter to this book",
          "title": "Book Id"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_chapter",
    "method": "DELETE",
    "path": "api/chapters/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a chapter.\n\nDESTRUCTIVE: typically moves the item to the recycle bin.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Chapter ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "export_chapter",
    "method": "GET",
    "path": "api/chapters/{id}/export/{format}",
    "query": [],
    "body": [],
    "raw": true,
    "description": "Export a chapter.\n\nText formats return 'content' (cut at max_chars); pdf and zip return only their size.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Chapter ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "format": {
          "default": "markdown",
          "description": "Export format",
          "enum": [
            "html",
            "pdf",
            "plaintext",
            "markdown",
            "zip"
          ],
          "title": "Format",
          "type": "string"
        },
        "max_chars": {
          "default": 50000,
          "description": "Maximum characters of text returned",
          "maximum": 500000,
          "minimum": 1,
          "title": "Max Chars",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_pages",
    "method": "GET",
    "path": "api/pages",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List pages visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_page",
    "method": "POST",
    "path": "api/pages",
    "query": [],
    "body": [
      "name",
      "book_id",
      "chapter_id",
      "markdown",
      "html"
    ],
    "raw": false,
    "description": "Create a page in a book or chapter.\n\nProvide book_id or chapter_id, and markdown or html content (not both).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "name": {
          "description": "Page name",
          "maxLength": 255,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "book_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Parent book ID (required without chapter_id)",
          "title": "Book Id"
        },
        "chapter_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Parent chapter ID (required without book_id)",
          "title": "Chapter Id"
        },
        "markdown": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Page content as Markdown (use instead of html)",
          "title": "Markdown"
        },
        "html": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Page content as HTML (use instead of markdown)",
          "title": "Html"
        }
      },
      "required": [
        "name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_page",
    "method": "GET",
    "path": "api/pages/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a page including its HTML and Markdown content.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Page ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_page",
    "method": "PUT",
    "path": "api/pages/{id}",
    "query": [],
    "body": [
      "name",
      "book_id",
      "chapter_id",
      "markdown",
      "html"
    ],
    "raw": false,
    "description": "Update a page. Providing book_id or chapter_id moves it.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Page ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 255,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New page name",
          "title": "Name"
        },
        "markdown": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New content as Markdown (use instead of html)",
          "title": "Markdown"
        },
        "html": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New content as HTML (use instead of markdown)",
          "title": "Html"
        },
        "book_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Move the page to this book",
          "title": "Book Id"
        },
        "chapter_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Move the page to this chapter",
          "title": "Chapter Id"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_page",
    "method": "DELETE",
    "path": "api/pages/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a page.\n\nDESTRUCTIVE: typically moves the item to the recycle bin.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Page ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "export_page",
    "method": "GET",
    "path": "api/pages/{id}/export/{format}",
    "query": [],
    "body": [],
    "raw": true,
    "description": "Export a page.\n\nText formats return 'content' (cut at max_chars); pdf and zip return only their size.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Page ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "format": {
          "default": "markdown",
          "description": "Export format",
          "enum": [
            "html",
            "pdf",
            "plaintext",
            "markdown",
            "zip"
          ],
          "title": "Format",
          "type": "string"
        },
        "max_chars": {
          "default": 50000,
          "description": "Maximum characters of text returned",
          "maximum": 500000,
          "minimum": 1,
          "title": "Max Chars",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_shelves",
    "method": "GET",
    "path": "api/shelves",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List shelves visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_shelf",
    "method": "POST",
    "path": "api/shelves",
    "query": [],
    "body": [
      "name",
      "description",
      "books"
    ],
    "raw": false,
    "description": "Create a shelf, optionally with books.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "name": {
          "description": "Shelf name",
          "maxLength": 255,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Shelf description",
          "title": "Description"
        },
        "books": {
          "anyOf": [
            {
              "items": {
                "type": "integer"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "IDs of books to put on the shelf",
          "title": "Books"
        }
      },
      "required": [
        "name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_shelf",
    "method": "GET",
    "path": "api/shelves/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a shelf with its books.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Shelf ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_shelf",
    "method": "PUT",
    "path": "api/shelves/{id}",
    "query": [],
    "body": [
      "name",
      "description",
      "books"
    ],
    "raw": false,
    "description": "Update a shelf. A books list replaces the existing book assignment.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Shelf ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 255,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New shelf name",
          "title": "Name"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New shelf description",
          "title": "Description"
        },
        "books": {
          "anyOf": [
            {
              "items": {
                "type": "integer"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Book IDs; replaces the existing assignment",
          "title": "Books"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_shelf",
    "method": "DELETE",
    "path": "api/shelves/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a shelf.\n\nDESTRUCTIVE: typically moves the item to the recycle bin.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Shelf ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_attachments",
    "method": "GET",
    "path": "api/attachments",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List attachments visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_attachment_link",
    "method": "POST",
    "path": "api/attachments",
    "query": [],
    "body": [
      "uploaded_to",
      "name",
      "link"
    ],
    "raw": false,
    "description": "Attach an external link to a page. File uploads are not supported by this service.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "uploaded_to": {
          "description": "ID of the page the attachment belongs to",
          "minimum": 1,
          "title": "Uploaded To",
          "type": "integer"
        },
        "name": {
          "description": "Attachment name",
          "maxLength": 255,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "link": {
          "description": "External URL of the attachment",
          "title": "Link",
          "type": "string"
        }
      },
      "required": [
        "uploaded_to",
        "name",
        "link"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_attachment",
    "method": "GET",
    "path": "api/attachments/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read the details and content of an attachment.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Attachment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_attachment",
    "method": "PUT",
    "path": "api/attachments/{id}",
    "query": [],
    "body": [
      "name",
      "link"
    ],
    "raw": false,
    "description": "Update an attachment's name or link.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Attachment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 255,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New attachment name",
          "title": "Name"
        },
        "link": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New external URL",
          "title": "Link"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_attachment",
    "method": "DELETE",
    "path": "api/attachments/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete an attachment. DESTRUCTIVE.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Attachment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_comments",
    "method": "GET",
    "path": "api/comments",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List comments visible to the user.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_comment",
    "method": "POST",
    "path": "api/comments",
    "query": [],
    "body": [
      "page_id",
      "html",
      "reply_to"
    ],
    "raw": false,
    "description": "Comment on a page.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "page_id": {
          "description": "ID of the page to comment on",
          "minimum": 1,
          "title": "Page Id",
          "type": "integer"
        },
        "html": {
          "description": "Comment content as HTML",
          "minLength": 1,
          "title": "Html",
          "type": "string"
        },
        "reply_to": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "local_id of the comment being replied to",
          "title": "Reply To"
        }
      },
      "required": [
        "page_id",
        "html"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_comment",
    "method": "GET",
    "path": "api/comments/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a comment with its direct replies.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Comment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_comment",
    "method": "PUT",
    "path": "api/comments/{id}",
    "query": [],
    "body": [
      "html",
      "archived"
    ],
    "raw": false,
    "description": "Update a comment's content or archived state.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Comment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "html": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New comment content as HTML",
          "title": "Html"
        },
        "archived": {
          "anyOf": [
            {
              "type": "boolean"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Archive state (top-level comments only)",
          "title": "Archived"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_comment",
    "method": "DELETE",
    "path": "api/comments/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a comment. DESTRUCTIVE.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Comment ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_content",
    "method": "GET",
    "path": "api/search",
    "query": [
      "query",
      "count",
      "page"
    ],
    "body": [],
    "raw": false,
    "description": "Search shelves, books, chapters and pages.\n\nSupports BookStack operators, e.g. 'onboarding {type:page}', '[tag_name=value]', '{in_name:policy}'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "description": "Search query; supports filters such as {type:page} or [tag]",
          "minLength": 1,
          "title": "Query",
          "type": "string"
        },
        "count": {
          "default": 20,
          "description": "Number of results to return",
          "maximum": 100,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "page": {
          "default": 1,
          "description": "Result page number",
          "minimum": 1,
          "title": "Page",
          "type": "integer"
        }
      },
      "required": [
        "query"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_in_book",
    "method": "GET",
    "path": "api/search/book/{id}",
    "query": [
      "query",
      "count",
      "page"
    ],
    "body": [],
    "raw": false,
    "description": "Search within one book.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "description": "Search query; supports filters such as {type:page} or [tag]",
          "minLength": 1,
          "title": "Query",
          "type": "string"
        },
        "count": {
          "default": 20,
          "description": "Number of results to return",
          "maximum": 100,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "page": {
          "default": 1,
          "description": "Result page number",
          "minimum": 1,
          "title": "Page",
          "type": "integer"
        },
        "id": {
          "description": "Book ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "query",
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_in_chapter",
    "method": "GET",
    "path": "api/search/chapter/{id}",
    "query": [
      "query",
      "count",
      "page"
    ],
    "body": [],
    "raw": false,
    "description": "Search within one chapter.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "description": "Search query; supports filters such as {type:page} or [tag]",
          "minLength": 1,
          "title": "Query",
          "type": "string"
        },
        "count": {
          "default": 20,
          "description": "Number of results to return",
          "maximum": 100,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "page": {
          "default": 1,
          "description": "Result page number",
          "minimum": 1,
          "title": "Page",
          "type": "integer"
        },
        "id": {
          "description": "Chapter ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "query",
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_tag_names",
    "method": "GET",
    "path": "api/tags/names",
    "query": [],
    "body": [],
    "raw": false,
    "description": "List tag names in use.",
    "inputSchema": {
      "type": "object",
      "properties": {},
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "list_tag_values",
    "method": "GET",
    "path": "api/tags/values-for-name",
    "query": [
      "name"
    ],
    "body": [],
    "raw": false,
    "description": "List the values used for a tag name.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "name": {
          "description": "Tag name",
          "minLength": 1,
          "title": "Name",
          "type": "string"
        }
      },
      "required": [
        "name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_content_permissions",
    "method": "GET",
    "path": "api/content-permissions/{content_type}/{content_id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read the content-level permission overrides of an item.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "content_type": {
          "description": "Type of the content item",
          "enum": [
            "page",
            "book",
            "chapter",
            "bookshelf"
          ],
          "title": "Content Type",
          "type": "string"
        },
        "content_id": {
          "description": "ID of the content item",
          "minimum": 1,
          "title": "Content Id",
          "type": "integer"
        }
      },
      "required": [
        "content_type",
        "content_id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_content_permissions",
    "method": "PUT",
    "path": "api/content-permissions/{content_type}/{content_id}",
    "query": [],
    "body": [
      "role_permissions",
      "fallback_permissions",
      "owner_id"
    ],
    "raw": false,
    "description": "Update content-level permission overrides of an item.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "content_type": {
          "description": "Type of the content item",
          "enum": [
            "page",
            "book",
            "chapter",
            "bookshelf"
          ],
          "title": "Content Type",
          "type": "string"
        },
        "content_id": {
          "description": "ID of the content item",
          "minimum": 1,
          "title": "Content Id",
          "type": "integer"
        },
        "role_permissions": {
          "anyOf": [
            {
              "items": {
                "additionalProperties": true,
                "type": "object"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Per-role overrides: [{'role_id': 1, 'view': true, 'create': false, ...}]",
          "title": "Role Permissions"
        },
        "fallback_permissions": {
          "anyOf": [
            {
              "additionalProperties": true,
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Permissions for roles without an override, e.g. {'inheriting': true}",
          "title": "Fallback Permissions"
        },
        "owner_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New owner user ID",
          "title": "Owner Id"
        }
      },
      "required": [
        "content_type",
        "content_id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_images",
    "method": "GET",
    "path": "api/image-gallery",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List gallery images and drawings.\n\nResults are paged with count/offset; the response has 'data' and 'total'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "read_image",
    "method": "GET",
    "path": "api/image-gallery/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read the details of an image, including thumbnail links.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Image ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_image",
    "method": "PUT",
    "path": "api/image-gallery/{id}",
    "query": [],
    "body": [
      "name"
    ],
    "raw": false,
    "description": "Rename an image.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Image ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 180,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New image name",
          "title": "Name"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_image",
    "method": "DELETE",
    "path": "api/image-gallery/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete an image. DESTRUCTIVE.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Image ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_recycle_bin",
    "method": "GET",
    "path": "api/recycle-bin",
    "query": [],
    "body": [],
    "raw": false,
    "description": "List deleted items in the recycle bin.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {},
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "restore_recycle_bin_item",
    "method": "PUT",
    "path": "api/recycle-bin/{deletion_id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Restore a deletion from the recycle bin.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "deletion_id": {
          "description": "Deletion ID from list_recycle_bin",
          "minimum": 1,
          "title": "Deletion Id",
          "type": "integer"
        }
      },
      "required": [
        "deletion_id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "destroy_recycle_bin_item",
    "method": "DELETE",
    "path": "api/recycle-bin/{deletion_id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Permanently delete an item from the recycle bin. DESTRUCTIVE and irreversible.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "deletion_id": {
          "description": "Deletion ID from list_recycle_bin",
          "minimum": 1,
          "title": "Deletion Id",
          "type": "integer"
        }
      },
      "required": [
        "deletion_id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_roles",
    "method": "GET",
    "path": "api/roles",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List roles.\n\nResults are paged with count/offset; the response has 'data' and 'total'. Requires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_role",
    "method": "POST",
    "path": "api/roles",
    "query": [],
    "body": [
      "display_name",
      "description",
      "permissions"
    ],
    "raw": false,
    "description": "Create a role.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "display_name": {
          "description": "Role name",
          "maxLength": 180,
          "minLength": 1,
          "title": "Display Name",
          "type": "string"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Role description",
          "title": "Description"
        },
        "permissions": {
          "anyOf": [
            {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Permission names, e.g. ['book-view-all']",
          "title": "Permissions"
        }
      },
      "required": [
        "display_name"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_role",
    "method": "GET",
    "path": "api/roles/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a role with its permissions and users.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Role ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_role",
    "method": "PUT",
    "path": "api/roles/{id}",
    "query": [],
    "body": [
      "display_name",
      "description",
      "permissions"
    ],
    "raw": false,
    "description": "Update a role.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Role ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "display_name": {
          "anyOf": [
            {
              "maxLength": 180,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New role name",
          "title": "Display Name"
        },
        "description": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New role description",
          "title": "Description"
        },
        "permissions": {
          "anyOf": [
            {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Permission names; replaces existing ones",
          "title": "Permissions"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_role",
    "method": "DELETE",
    "path": "api/roles/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete a role. DESTRUCTIVE.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "Role ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_users",
    "method": "GET",
    "path": "api/users",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List users.\n\nResults are paged with count/offset; the response has 'data' and 'total'. Requires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "create_user",
    "method": "POST",
    "path": "api/users",
    "query": [],
    "body": [
      "name",
      "email",
      "password",
      "send_invite",
      "roles"
    ],
    "raw": false,
    "description": "Create a user.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "name": {
          "description": "Name of the new user",
          "maxLength": 100,
          "minLength": 1,
          "title": "Name",
          "type": "string"
        },
        "email": {
          "description": "Email of the new user",
          "format": "email",
          "title": "Email",
          "type": "string"
        },
        "password": {
          "anyOf": [
            {
              "minLength": 8,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Password of the new user",
          "title": "Password"
        },
        "send_invite": {
          "default": false,
          "description": "Email an invite instead of setting a password",
          "title": "Send Invite",
          "type": "boolean"
        },
        "roles": {
          "anyOf": [
            {
              "items": {
                "type": "integer"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Role IDs to assign",
          "title": "Roles"
        }
      },
      "required": [
        "name",
        "email"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "read_user",
    "method": "GET",
    "path": "api/users/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read a user.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "User ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "update_user",
    "method": "PUT",
    "path": "api/users/{id}",
    "query": [],
    "body": [
      "name",
      "email",
      "password",
      "roles"
    ],
    "raw": false,
    "description": "Update a user.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "User ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "name": {
          "anyOf": [
            {
              "maxLength": 100,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New name",
          "title": "Name"
        },
        "email": {
          "anyOf": [
            {
              "format": "email",
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New email",
          "title": "Email"
        },
        "password": {
          "anyOf": [
            {
              "minLength": 8,
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "New password",
          "title": "Password"
        },
        "roles": {
          "anyOf": [
            {
              "items": {
                "type": "integer"
              },
              "type": "array"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Role IDs; replaces existing ones",
          "title": "Roles"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_user",
    "method": "DELETE",
    "path": "api/users/{id}",
    "query": [],
    "body": [
      "migrate_ownership_id"
    ],
    "raw": false,
    "description": "Delete a user. DESTRUCTIVE.\n\nRequires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "description": "User ID",
          "minimum": 1,
          "title": "Id",
          "type": "integer"
        },
        "migrate_ownership_id": {
          "anyOf": [
            {
              "minimum": 1,
              "type": "integer"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "User ID to receive ownership of the deleted user's content",
          "title": "Migrate Ownership Id"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_audit_log",
    "method": "GET",
    "path": "api/audit-log",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List audit log events.\n\nResults are paged with count/offset; the response has 'data' and 'total'. Requires BookStack admin permissions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "default": 20,
          "description": "Number of items to return",
          "maximum": 500,
          "minimum": 1,
          "title": "Count",
          "type": "integer"
        },
        "offset": {
          "default": 0,
          "description": "Number of items to skip",
          "minimum": 0,
          "title": "Offset",
          "type": "integer"
        },
        "sort": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Sort field with direction, e.g. '+name' or '-updated_at'",
          "title": "Sort"
        },
        "filter": {
          "anyOf": [
            {
              "additionalProperties": {
                "type": "string"
              },
              "type": "object"
            },
            {
              "type": "null"
            }
          ],
          "default": null,
          "description": "Field filters, e.g. {'name': 'value'} or {'name:like': '%value%'}",
          "title": "Filter"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "read_image_data",
    "method": "GET",
    "path": "api/image-gallery/{id}/data",
    "query": [],
    "body": [],
    "raw": true,
    "description": "Read the image file of a gallery image. Binary images are returned as a size summary only.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer",
          "minimum": 1,
          "description": "Image ID"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "read_image_data_for_url",
    "method": "GET",
    "path": "api/image-gallery/url/data",
    "query": [
      "url"
    ],
    "body": [],
    "raw": true,
    "description": "Read the image data stored behind a BookStack image URL. Binary images are returned as a size summary only.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "url": {
          "type": "string",
          "description": "Full image URL on this BookStack instance"
        }
      },
      "required": [
        "url"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "list_imports",
    "method": "GET",
    "path": "api/imports",
    "query": [
      "count",
      "offset",
      "sort",
      "filter"
    ],
    "body": [],
    "raw": false,
    "description": "List page import jobs (ZIP imports are created in BookStack; this lists and reads their status).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "count": {
          "type": "integer",
          "description": "Items per page"
        },
        "offset": {
          "type": "integer",
          "description": "Items to skip"
        },
        "sort": {
          "type": [
            "string",
            "null"
          ],
          "description": "Sort field, e.g. '+name' or '-created_at'"
        },
        "filter": {
          "type": [
            "object",
            "null"
          ],
          "additionalProperties": {
            "type": "string"
          },
          "description": "Field filters, e.g. {\"name\": \"x\"}"
        }
      },
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "read_import",
    "method": "GET",
    "path": "api/imports/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Read the status of one import job.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer",
          "minimum": 1,
          "description": "Import ID"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "delete_import",
    "method": "DELETE",
    "path": "api/imports/{id}",
    "query": [],
    "body": [],
    "raw": false,
    "description": "Delete an import job record. Does not undo content already imported.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer",
          "minimum": 1,
          "description": "Import ID"
        }
      },
      "required": [
        "id"
      ],
      "additionalProperties": false
    }
  }
];
