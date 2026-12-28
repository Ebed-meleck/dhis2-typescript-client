import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { DataValuesService } from "../data-values/data-values.service";
import { Dhis2Module } from "../dhis2/dhis2.module";
import { MetadataService } from "../metadata/metadata.service";
import { OrganisationUnitsService } from "../organisation-units/organisation-units.service";
import { TrackerService } from "../tracker/tracker.service";
import { AppController } from "./app.controller";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    Dhis2Module.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseUrl: config.getOrThrow<string>("DHIS2_BASE_URL"),
        auth: { type: "pat", token: config.getOrThrow<string>("DHIS2_PAT") }
      })
    })
  ],
  controllers: [AppController],
  providers: [OrganisationUnitsService, DataValuesService, MetadataService, TrackerService]
})
export class AppModule {}
