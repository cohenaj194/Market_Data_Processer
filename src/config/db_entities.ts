import {Db} from "./db";
import restify from "restify";

export interface Ctx {
    db: Db
    server:  restify.Server
    ga: string
}

