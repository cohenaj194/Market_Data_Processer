const childProcess = require('child_process');


function runScript(scriptPath,successMsg,parms) {
    let invoked = false;
    let process = childProcess.fork(scriptPath,parms);

    process.on('exit', function (code) {
        if (invoked){return}else{invoked = true;}
        let err = code === 0 ? null : 'exit code ' + code;
        if(err === null){console.log("success",successMsg)}else{console.log("error",err)}
    });

}

runScript('./recipeController.js','Finished Recipes',[]);