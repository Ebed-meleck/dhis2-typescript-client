import { DynamicModule, FactoryProvider, Module, ModuleMetadata, Provider } from "@nestjs/common";
import { createDhis2Client, type Dhis2Client, type Dhis2ClientConfig } from "dhis2-typescript-client";
import { DHIS2_CLIENT } from "./dhis2.constants";
import { Dhis2Service } from "./dhis2.service";

export type Dhis2ModuleAsyncOptions = Pick<ModuleMetadata, "imports"> &
  Pick<FactoryProvider<Dhis2ClientConfig>, "inject" | "useFactory">;

@Module({})
export class Dhis2Module {
  public static forRoot(config: Dhis2ClientConfig): DynamicModule {
    const clientProvider: Provider<Dhis2Client> = {
      provide: DHIS2_CLIENT,
      useValue: createDhis2Client(config)
    };

    return {
      module: Dhis2Module,
      providers: [clientProvider, Dhis2Service],
      exports: [DHIS2_CLIENT, Dhis2Service]
    };
  }

  public static forRootAsync(options: Dhis2ModuleAsyncOptions): DynamicModule {
    const clientProvider: Provider<Dhis2Client> = {
      provide: DHIS2_CLIENT,
      inject: options.inject ?? [],
      useFactory: async (...dependencies: Parameters<typeof options.useFactory>): Promise<Dhis2Client> => {
        const config = await options.useFactory(...dependencies);
        return createDhis2Client(config);
      }
    };

    return {
      module: Dhis2Module,
      imports: options.imports ?? [],
      providers: [clientProvider, Dhis2Service],
      exports: [DHIS2_CLIENT, Dhis2Service]
    };
  }
}
