# Definición de la Infraestructura en CDK

Instala las dependencias necesarias:

bash
Copiar
Editar
npm install @aws-cdk/aws-ec2 @aws-cdk/aws-ecs @aws-cdk/aws-elasticloadbalancingv2
En el archivo lib/ecs-fargate-app-stack.ts, reemplaza el contenido con el siguiente código:

typescript
Copiar
Editar
import * as cdk from 'aws-cdk-lib';
import { Stack, StackProps } from 'aws-cdk-lib';
import { Vpc, SubnetType } from 'aws-cdk-lib/aws-ec2';
import { Cluster, FargateTaskDefinition, ContainerImage, FargateService } from 'aws-cdk-lib/aws-ecs';
import { ApplicationLoadBalancer, ApplicationProtocol } from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import { Construct } from 'constructs';

export class EcsFargateAppStack extends Stack {
    constructor(scope: Construct, id: string, props?: StackProps) {
        super(scope, id, props);

        // Crear la VPC
        const vpc = new Vpc(this, 'Vpc', {
            maxAzs: 2,
            subnetConfiguration: [
                {
                    cidrMask: 24,
                    name: 'PublicSubnet',
                    subnetType: SubnetType.PUBLIC,
                },
                {
                    cidrMask: 24,
                    name: 'PrivateSubnet',
                    subnetType: SubnetType.PRIVATE_WITH_EGRESS,
                }
            ]
        });

        // Crear el clúster ECS Fargate
        const cluster = new Cluster(this, 'EcsCluster', {
            vpc
        });

        // Definir la task definition para la aplicación
        const taskDefinition = new FargateTaskDefinition(this, 'TaskDef');
        const container = taskDefinition.addContainer('AppContainer', {
            image: ContainerImage.fromRegistry('nginx'),
            memoryLimitMiB: 512,
            cpu: 256
        });

        // Añadir un puerto de escucha al contenedor
        container.addPortMappings({
            containerPort: 80
        });

        // Crear el servicio ECS con Fargate
        const fargateService = new FargateService(this, 'FargateService', {
            cluster,
            taskDefinition,
            desiredCount: 2,
            assignPublicIp: false,
            vpcSubnets: {
                subnetType: SubnetType.PRIVATE_WITH_EGRESS
            }
        });

        // Crear el Application Load Balancer
        const alb = new ApplicationLoadBalancer(this, 'ALB', {
            vpc,
            internetFacing: true
        });

        // Añadir un listener HTTP en el puerto 80
        const listener = alb.addListener('HttpListener', {
            port: 80,
            protocol: ApplicationProtocol.HTTP
        });

        // Añadir el servicio ECS como destino del listener
        listener.addTargets('EcsTargets', {
            port: 80,
            targets: [fargateService],
            healthCheck: {
                path: '/',
                interval: cdk.Duration.seconds(60)
            }
        });

        // Configurar autoescalado
        const scalableTarget = fargateService.autoScaleTaskCount({
            minCapacity: 2,
            maxCapacity: 5
        });

        scalableTarget.scaleOnCpuUtilization('CpuScaling', {
            targetUtilizationPercent: 70
        });

        // Exportar la URL del Load Balancer
        new cdk.CfnOutput(this, 'LoadBalancerDNS', {
            value: alb.loadBalancerDnsName
        });
    }
}
Este código define una pila de CDK que crea una VPC, un clúster ECS Fargate, una definición de tarea con un contenedor NGINX, un servicio ECS y un Application Load Balancer que escucha en el puerto 80.

##  Desplegar la Infraestructura
Compila el proyecto:

bash
Copiar
Editar
npm run build
Revisa la pila de CDK:

bash
Copiar
Editar
cdk synth
Este comando genera el CloudFormation template que CDK utilizará para desplegar la infraestructura.

Despliega la pila:

bash
Copiar
Editar
cdk deploy
Durante el despliegue, CDK te pedirá confirmación para realizar cambios en tu cuenta de AWS. Escribe "y" y presiona Enter para continuar.

