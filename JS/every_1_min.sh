#!/bin/bash

echo "Controller: Build"
node controller_build.js

echo "Controller: Transactions"
node controller_transactions.js