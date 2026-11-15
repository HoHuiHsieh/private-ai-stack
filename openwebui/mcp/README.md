# MCP tool server files for Open WebUI

Each `tool-server-<name>.json` file is one MCP connection for Open WebUI. Import them from the Open WebUI
admin settings (see [doc/mcp-open-webui-setup.md](../../doc/mcp-open-webui-setup.md), section 3).

> **Change the URL before you import.** Every file uses the sample host
> `app.192-168-0-107.sslip.io` in its `url`. Open WebUI would connect to that host, not to your server.
> Replace it with the host of your own `APP_PUBLIC_URL`, for example:
>
> ```sh
> sed -i 's/app\.192-168-0-107\.sslip\.io/<your-app-host>/g' openwebui/mcp/tool-server-*.json
> ```
>
> Do not commit the change. The files are tracked in git, so keep your host out of the repository, or
> use `git stash` / `git checkout -- openwebui/mcp` to restore the sample values before you commit.
