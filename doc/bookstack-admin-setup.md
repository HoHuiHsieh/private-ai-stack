# BookStack admin accounts (Keycloak login only)

BookStack in this stack signs users in only through Keycloak (`AUTH_METHOD=oidc`). There is no
password login, so an admin account has to be linked to a Keycloak user. This page covers how to
create Keycloak users and how to make one of them a BookStack admin.

Commands run from the repository root. Replace the placeholder values in angle brackets.

## 1. Create the user in Keycloak

1. Open the Keycloak admin console at `https://<AUTH_HOST>/admin/`. The admin login is in
   `env/.env.keycloak`; do not copy it into this document.
2. Switch to the **ai-stack** realm.
3. Go to **Users → Add user**. Set the username and email, and turn on **Email verified**.
4. Open the user's **Credentials** tab and set a password. Turn off **Temporary** unless the user
   should change it at first login.
5. On the user's details page, copy the **ID**. This UUID is the `sub` claim BookStack receives on
   login, so it is the value BookStack matches against.

## 2. Link the Keycloak user to a BookStack admin

Use this when the user has not signed in to BookStack yet:

```sh
docker compose exec bookstack php artisan bookstack:create-admin \
  --email=<user-email> \
  --name="<display name>" \
  --external-auth-id=<keycloak-user-id> \
  --generate-password --no-interaction
```

The generated password is not needed, because the user signs in only through Keycloak.

When the command finishes, the user signs in with the Keycloak button and gets the Admin role.

## 3. If the user has already signed in

If the user has already signed in through Keycloak, BookStack has an account for them, and
`bookstack:create-admin` stops with:

```
Could not create admin account.
An account with the email address "<user-email>" already exists.
```

In that case, add the Admin role directly. Role id 1 is Admin. Check the role list first:

```sh
docker compose exec mariadb sh -c \
  'mariadb -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE" -e "SELECT id, display_name FROM roles;"'
```

Find the user's id, then add the role. `role_user` has only `user_id` and `role_id` columns, so
there is no `created_at` column to set:

```sh
docker compose exec mariadb sh -c \
  'mariadb -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE" -e "SELECT id, email, external_auth_id FROM users WHERE email='"'"'<user-email>'"'"';"'

docker compose exec mariadb sh -c \
  'mariadb -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE" -e "INSERT INTO role_user (user_id, role_id) VALUES (<user-id>, 1);"'
```

Check that `external_auth_id` matches the Keycloak ID from step 1. If it does not, the user will
not be matched on login, so fix that first.

Sign in again with Keycloak. The role is read on login, so the user may need to log out and back in.

## 4. Verify

1. Sign in to BookStack with the Keycloak button.
2. Open the user menu and go to **Settings → Users**. The page is only visible to admins.
3. Or check the role in the database:

```sh
docker compose exec mariadb sh -c \
  'mariadb -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE" -e "SELECT r.display_name FROM role_user ru JOIN roles r ON r.id = ru.role_id JOIN users u ON u.id = ru.user_id WHERE u.email='"'"'<user-email>'"'"';"'
```

## Notes

- The stack's default BookStack account (`admin@admin.com`) may still exist from a fresh install.
  Change its password or delete it once a Keycloak admin is in place.
- BookStack trusts the stack CA for OIDC discovery through `bookstack/php-local.ini`. If Keycloak
  login fails with a certificate error, check that file and the `bookstack` volume mounts in
  `docker-compose.yml`.
