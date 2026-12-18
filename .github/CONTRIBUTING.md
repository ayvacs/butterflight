# Contributing to Butterflight

Thank you for your interest in contributing to Butterflight! Whether you are
reporting a bug, suggesting an improvement, or submitting code, your help is
appreciated.

By participating in this project, you agree to abide by our Code of Conduct.

## Bug Reports

Before opening a bug report, please search the
[existing issues](https://github.com/ayvacs/butterflight/issues) to see if the
problem has already been reported.

If not, open a new issue and include as much of the following as possible:

* A clear, descriptive title
* The area affected (for example, `desktop` or `web`)
* Your operating system and Butterflight version
* Step-by-step instructions to reproduce the issue
* Expected behavior vs. what actually happened
* Relevant logs, error messages, or screenshots

## Feature Requests

If you have an idea for a new feature or improvement, please check
[existing issues](https://github.com/ayvacs/butterflight/issues) first to avoid
duplicates.

When opening a feature request, please describe:

* The problem or workflow you are trying to improve
* The proposed behavior or solution
* Any alternatives you have considered

## Pull Requests

### 1. Set Up Your Environment

Install the prerequisites listed in [README.md](README.md#prerequisites).
Then fork the repository, clone your fork, and install dependencies from the
repository root.

### 2. Make Your Changes

* Create a new branch from `main` for your work.
* Keep changes focused on a single bug fix or feature.
* Follow the existing code style and formatting conventions in the workspace
  you are modifying (`desktop/` or `web/`).

You can run the app locally during development with:

```sh
just dev
just dev-desktop
just dev-web
```

### 3. Verify Your Changes

Before opening a pull request, run the project checks and tests from the
repository root:

```sh
just check
just test
```

If you changed build or packaging configuration, also verify the relevant build:

```sh
just build
```

### 4. Submit the Pull Request

* Push your branch to your fork and open a pull request against `main`.
* Provide a clear summary of what changed and why, and link any related issues
  (for example, `Closes #123`).
* Be responsive to review feedback.

## License

By contributing to Butterflight, you agree that your contributions will be
licensed under the [GNU General Public License v3.0](LICENSE).
