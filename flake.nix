{
  description = "DataWars2 API";

  inputs = {
    nixpkgs.url = "nixpkgs/nixos-unstable";
    utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, utils, ... }: utils.lib.eachDefaultSystem (system:
    let

      pkgs = import nixpkgs {
        inherit system;
        overlays = [ ];
      };

      package_name = "api_dw2";
      # name in teh package.json
      package_name_alt = "gw2_api_market_data";

      # set the node version here
      nodejs = pkgs.pkgs.nodejs-16_x;

    in rec {

      packages."${package_name}" = let
          original = pkgs.mkYarnPackage {
            name = "${package_name}";
            buildInputs = [
              nodejs
            ];
            src = ./.;
            packageJSON = "${./package.json}";
            yarnLock = "${./yarn.lock}";
            buildPhase = "yarn build";
          };
        # takes teh outpout and makes it nicer
        in pkgs.stdenv.mkDerivation {
          name = "${package_name}";
          src = original;
          installPhase = ''
            mkdir -p $out
            cp -R $src/libexec/${package_name_alt}/deps/${package_name_alt}/. $out
            rm $out/node_modules
            cp -R $src/libexec/${package_name_alt}/node_modules/. $out/node_modules
          '';
        };


      defaultPackage = packages."${package_name}";

      nixosModule = { lib, pkgs, config, ... }:
        with lib;
        let
          cfg = config.services."${package_name}";
        in {
          options.services."${package_name}" = {
            enable = mkEnableOption "enable ${package_name}";

            config = mkOption rec {
              type = types.str;
              default = "./.env";
              example = default;
              description = "The env file";
            };

           # specific for teh program running
           prefix = mkOption rec {
              type = types.str;
              default = "silver_";
              example = default;
              description = "The prefix used to name service/folders";
           };

           user = mkOption rec {
              type = types.str;
              default = "${package_name}";
              example = default;
              description = "The user to run the service";
           };

          };

          config = mkIf cfg.enable {

            systemd.services."${cfg.prefix}${cfg.user}" = {
              description = "Dw2 API";

              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              wants = [ ];
              serviceConfig = {
                # fill figure this out in teh future
                DynamicUser=true;
                Restart = "always";
                ExecStart = "${nodejs}/bin/node ${self.defaultPackage."${system}"}";
                EnvironmentFile = "${cfg.config}";
              };
            };
            
            # add timers ehre
            systemd.services."${cfg.prefix}${cfg.user}_min_01" = {
              description = "Dw2 API Min 01";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/min_01.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_min_01" = {
              description="Run Dw2 API Min 01";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* *:*:00";
                Unit = "${cfg.prefix}${cfg.user}_min_01.service";
                Persistent=true;
              };
            };
            
            
            systemd.services."${cfg.prefix}${cfg.user}_min_04" = {
              description = "Dw2 API Min 04";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/min_04.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_min_04" = {
              description="Run Dw2 API Min 04";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* *:*:00/4";
                Unit = "${cfg.prefix}${cfg.user}_min_04.service";
                Persistent=true;
              };
            };
            
            systemd.services."${cfg.prefix}${cfg.user}_min_15" = {
              description = "Dw2 API Min 15";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/min_15.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_min_15" = {
              description="Run Dw2 API Min 15";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* *:*:00/15";
                Unit = "${cfg.prefix}${cfg.user}_min_15.service";
                Persistent=true;
              };
            };
            
            
            systemd.services."${cfg.prefix}${cfg.user}_hour_01" = {
              description = "Dw2 API Hour 01";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/hour_01.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_hour_01" = {
              description="Run Dw2 API Hour 01";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* *:00:00";
                Unit = "${cfg.prefix}${cfg.user}_hour_01.service";
                Persistent=true;
              };
            };
            
            systemd.services."${cfg.prefix}${cfg.user}_hour_02" = {
              description = "Dw2 API Hour 02";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/hour_02.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_hour_01" = {
              description="Run Dw2 API Hour 02";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* *:00:00/2";
                Unit = "${cfg.prefix}${cfg.user}_hour_02.service";
                Persistent=true;
              };
            };
            
            
            systemd.services."${cfg.prefix}${cfg.user}_day_01" = {
              description = "Dw2 API Day 01";
              
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              serviceConfig = {
                Type = "oneshot";
                DynamicUser=true;
                ExecStart = "${pkgs.bash}/bin/bash -c 'PATH=${nodejs}/bin:$PATH && ${self.defaultPackage."${system}"}/cron/day_01.sh'";
                EnvironmentFile = "${cfg.config}";
              };
            };
             
            systemd.timers."${cfg.prefix}${cfg.user}_day_01" = {
              description="Run Dw2 API Day 01";
              
              wantedBy = [ "timers.target" ];
              partOf = [ "${cfg.user}_update.service" ];
              timerConfig = {
                OnCalendar = "*-*-* 00:30:00";
                Unit = "${cfg.prefix}${cfg.user}_day_01.service";
                Persistent=true;
              };
            };
            
          };

        };


    });
}