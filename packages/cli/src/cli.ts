#!/usr/bin/env -S node --import tsx

import { runCli } from "./runCli.js";

process.exitCode = await runCli();
