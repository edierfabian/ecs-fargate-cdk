import * as cdk from 'aws-cdk-lib';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import { Stack, StackProps } from 'aws-cdk-lib';
import { Vpc, SubnetType, IpAddresses } from 'aws-cdk-lib/aws-ec2';
import { Cluster, FargateTaskDefinition, ContainerImage, FargateService } from 'aws-cdk-lib/aws-ecs';
import { ApplicationLoadBalancer, ApplicationProtocol } from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import { Construct } from 'constructs';

export class EcsFargateCdkStack extends Stack {
    constructor(scope: Construct, id: string, props?: StackProps) {
        super(scope, id, props);

        // Parámetros configurables
        const vpcCidr = this.node.tryGetContext("vpcCidr") || "10.0.0.0/16";
        const maxAzs = Number(this.node.tryGetContext("maxAzs") || 2);

        // Crear la VPC
        const vpc = new Vpc(this, 'Vpc', {
            ipAddresses: IpAddresses.cidr(vpcCidr),
            maxAzs: maxAzs,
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

        // Añadir un listener HTTP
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
            // Crear un repositorio ECR
        const repository = new ecr.Repository(this, 'PruebaTecRepo', {
            repositoryName: 'pruebatecnica-repositorio', // Cambia el nombre si lo deseas
            removalPolicy: cdk.RemovalPolicy.RETAIN, // Evita que se elimine accidentalmente
            lifecycleRules: [
            {
                maxImageCount: 5, // Mantiene solo las últimas 5 imágenes
            },
            ],
        });
    
        new cdk.CfnOutput(this, 'EcrRepoUri', {
            value: repository.repositoryUri,
            description: 'URI del repositorio ECR',
        });
    }
}
